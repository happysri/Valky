"""
Publishes the rendered reel and keeps score.

    python publish_social.py              # upload output/daily-reel.mp4 as a YouTube Short and an Instagram Reel
    python publish_social.py --dry-run    # say what would happen, upload nothing
    python publish_social.py --metrics    # refresh view counts and mark the best hooks (also runs by itself on Sundays)

Each network is optional: when its secrets are missing it is skipped with a note and the run
still succeeds. A reel built from demonstration listings (publishable: false) is never uploaded.

Secrets (environment variables; in GitHub they are repository secrets):
    YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN
    IG_ACCESS_TOKEN, IG_USER_ID
Optional:
    YOUTUBE_PRIVACY     public (default), unlisted or private
    REEL_PUBLIC_URL     public https URL of the same mp4; if set, Instagram fetches it from there
    IG_GRAPH_HOST       graph.facebook.com (default) or graph.instagram.com, matching the token type
    IG_API_VERSION      Graph API version, default v24.0
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time

import requests

from studio_tools import HERE

HISTORY = os.path.join(HERE, "history.json")
META = os.path.join(HERE, "output", "reel.json")
TIMEOUT = 60


class Skip(Exception):
    """This network cannot be used right now (missing secret, unreachable file). Not a failure."""


class Failed(Exception):
    """An upload was attempted and did not go through."""


def env(name: str) -> str:
    return os.environ.get(name, "").strip()


def api_error(response: requests.Response) -> str:
    """Status plus the service's own short message. Request headers and tokens are never included."""
    try:
        body = response.json()
        error = body.get("error", body)
        message = error.get("message") or error.get("error_description") or error if isinstance(error, dict) else error
    except ValueError:
        message = response.text[:200]
    return f"HTTP {response.status_code}: {str(message)[:300]}"


def load_history() -> list[dict]:
    try:
        with open(HISTORY, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except FileNotFoundError:
        return []


def save_history(entries: list[dict]) -> None:
    with open(HISTORY, "w", encoding="utf-8", newline="\n") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
        f.write("\n")


# ---------- YouTube ----------


def youtube_token() -> str:
    client_id, secret, refresh = env("YOUTUBE_CLIENT_ID"), env("YOUTUBE_CLIENT_SECRET"), env("YOUTUBE_REFRESH_TOKEN")
    missing = [n for n, v in (("YOUTUBE_CLIENT_ID", client_id), ("YOUTUBE_CLIENT_SECRET", secret), ("YOUTUBE_REFRESH_TOKEN", refresh)) if not v]
    if missing:
        raise Skip(f"YouTube skipped: {', '.join(missing)} not set.")
    response = requests.post(
        "https://oauth2.googleapis.com/token",
        data={"client_id": client_id, "client_secret": secret, "refresh_token": refresh, "grant_type": "refresh_token"},
        timeout=TIMEOUT,
    )
    if response.status_code != 200:
        raise Failed(f"YouTube sign-in failed ({api_error(response)}). The refresh token may have expired or been revoked.")
    return response.json()["access_token"]


def youtube_upload(video: str, meta: dict) -> str:
    """Resumable upload (YouTube Data API v3). Returns the video id."""
    token = youtube_token()
    size = os.path.getsize(video)
    yt = meta["youtube"]
    body = {
        "snippet": {
            "title": yt["title"][:100],
            "description": yt["description"][:4900],
            "tags": yt.get("tags", [])[:15],
            "categoryId": "27",  # Education
            "defaultLanguage": "te",
        },
        "status": {"privacyStatus": env("YOUTUBE_PRIVACY") or "public", "selfDeclaredMadeForKids": False},
    }
    start = requests.post(
        "https://www.googleapis.com/upload/youtube/v3/videos",
        params={"uploadType": "resumable", "part": "snippet,status"},
        headers={"Authorization": f"Bearer {token}", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)},
        json=body,
        timeout=TIMEOUT,
    )
    session = start.headers.get("Location")
    if start.status_code != 200 or not session:
        raise Failed(f"YouTube did not open an upload session ({api_error(start)}).")

    offset = 0
    for attempt in range(4):
        try:
            with open(video, "rb") as f:
                f.seek(offset)
                headers = {"Content-Type": "video/mp4", "Content-Length": str(size - offset)}
                if offset:
                    headers["Content-Range"] = f"bytes {offset}-{size - 1}/{size}"
                response = requests.put(session, data=f, headers=headers, timeout=600)
            if response.status_code in (200, 201):
                return response.json()["id"]
            if response.status_code < 500:
                raise Failed(f"YouTube rejected the upload ({api_error(response)}).")
        except requests.RequestException as error:
            print(f"  upload interrupted ({type(error).__name__}), resuming ...")
        # Ask how much arrived, then continue from there.
        time.sleep(3 * (attempt + 1))
        status = requests.put(session, headers={"Content-Length": "0", "Content-Range": f"bytes */{size}"}, timeout=TIMEOUT)
        if status.status_code in (200, 201):
            return status.json()["id"]
        if status.status_code == 308 and "Range" in status.headers:
            offset = int(status.headers["Range"].split("-")[1]) + 1
        else:
            offset = 0
    raise Failed("YouTube upload did not complete after several attempts.")


# ---------- Instagram ----------


def graph(path: str) -> str:
    return f"https://{env('IG_GRAPH_HOST') or 'graph.facebook.com'}/{env('IG_API_VERSION') or 'v24.0'}/{path}"


def instagram_publish(video: str, meta: dict) -> str:
    """Reels container, then publish (Instagram Graph API). Returns the media id."""
    token, user = env("IG_ACCESS_TOKEN"), env("IG_USER_ID")
    missing = [n for n, v in (("IG_ACCESS_TOKEN", token), ("IG_USER_ID", user)) if not v]
    if missing:
        raise Skip(f"Instagram skipped: {', '.join(missing)} not set.")
    auth = {"Authorization": f"Bearer {token}"}
    ig = meta["instagram"]
    caption = (ig["caption"] + "\n\n" + " ".join("#" + h for h in ig.get("hashtags", [])))[:2200]

    # Instagram normally downloads the video itself, which needs an address anyone can open.
    public_url = env("REEL_PUBLIC_URL")
    if public_url:
        try:
            probe = requests.get(public_url, stream=True, timeout=TIMEOUT)
            reachable = probe.status_code == 200
            probe.close()
        except requests.RequestException:
            reachable = False
        if not reachable:
            print("  REEL_PUBLIC_URL cannot be opened without signing in (private repository?). Using direct upload instead.")
            public_url = ""

    fields = {"media_type": "REELS", "caption": caption, "share_to_feed": "true"}
    if public_url:
        fields["video_url"] = public_url
    else:
        fields["upload_type"] = "resumable"
    created = requests.post(graph(f"{user}/media"), data=fields, headers=auth, timeout=TIMEOUT)
    if created.status_code != 200:
        raise Failed(f"Instagram did not create the Reel container ({api_error(created)}).")
    container = created.json()["id"]

    if not public_url:
        # Direct upload of the file to the address Instagram returned for this container.
        target = created.json().get("uri") or f"https://rupload.facebook.com/ig-api-upload/{env('IG_API_VERSION') or 'v24.0'}/{container}"
        size = os.path.getsize(video)
        with open(video, "rb") as f:
            sent = requests.post(target, data=f, headers={"Authorization": f"OAuth {token}", "offset": "0", "file_size": str(size), "Content-Length": str(size)}, timeout=600)
        if sent.status_code != 200:
            raise Failed(f"Instagram did not accept the video file ({api_error(sent)}). Set REEL_PUBLIC_URL to a public copy of the mp4 as the other route.")

    for _ in range(40):  # up to about five minutes of processing
        time.sleep(8)
        state = requests.get(graph(container), params={"fields": "status_code,status"}, headers=auth, timeout=TIMEOUT)
        code = state.json().get("status_code") if state.status_code == 200 else None
        if code == "FINISHED":
            break
        if code in ("ERROR", "EXPIRED"):
            raise Failed(f"Instagram could not process the video: {str(state.json().get('status'))[:200]}")
    else:
        raise Failed("Instagram was still processing the video after five minutes.")

    published = requests.post(graph(f"{user}/media_publish"), data={"creation_id": container}, headers=auth, timeout=TIMEOUT)
    if published.status_code != 200:
        raise Failed(f"Instagram did not publish the Reel ({api_error(published)}).")
    return published.json()["id"]


# ---------- Weekly metrics ----------


def sync_metrics(history: list[dict]) -> bool:
    """
    Reads how the last week's Shorts did and flags the best hooks `high_retention`, which the
    Creative Director step then models new hooks on. Uses average percentage viewed when the
    token may read YouTube Analytics, otherwise plain view counts. Returns True if anything changed.
    """
    try:
        token = youtube_token()
    except Skip as note:
        print(str(note).replace("YouTube skipped", "Metrics skipped"))
        return False
    since = (dt.date.today() - dt.timedelta(days=8)).isoformat()
    recent = [e for e in history if e.get("youtube_id") and str(e.get("date", "")) >= since]
    if not recent:
        print("Metrics: no published Shorts in the last week.")
        return False
    ids = ",".join(e["youtube_id"] for e in recent)
    auth = {"Authorization": f"Bearer {token}"}

    stats = requests.get("https://www.googleapis.com/youtube/v3/videos", params={"part": "statistics", "id": ids, "maxResults": 50}, headers=auth, timeout=TIMEOUT)
    if stats.status_code != 200:
        raise Failed(f"Could not read video statistics ({api_error(stats)}).")
    views = {item["id"]: int(item.get("statistics", {}).get("viewCount", 0)) for item in stats.json().get("items", [])}

    retention: dict[str, float] = {}
    report = requests.get(
        "https://youtubeanalytics.googleapis.com/v2/reports",
        params={"ids": "channel==MINE", "startDate": since, "endDate": dt.date.today().isoformat(), "metrics": "views,averageViewPercentage", "dimensions": "video", "filters": f"video=={ids}"},
        headers=auth,
        timeout=TIMEOUT,
    )
    if report.status_code == 200:
        retention = {row[0]: float(row[2]) for row in report.json().get("rows", [])}
    else:
        print("  retention report not available for this token (needs the yt-analytics.readonly scope): ranking by views.")

    for entry in recent:
        entry["views"] = views.get(entry["youtube_id"], entry.get("views", 0))
        if entry["youtube_id"] in retention:
            entry["retention"] = round(retention[entry["youtube_id"]], 1)
        entry["high_retention"] = False
    # Winners need a real audience and a real field to beat: the top two of at least four.
    ranked = sorted((e for e in recent if e["views"] >= 50), key=lambda e: (e.get("retention", 0), e["views"]), reverse=True)
    winners = ranked[:2] if len(recent) >= 4 else []
    for entry in winners:
        entry["high_retention"] = True
    print(f"Metrics: {len(recent)} Shorts checked, {len(winners)} marked high_retention.")
    for entry in winners:
        print(f"  winner: \"{entry.get('hook')}\" ({entry['views']} views)")
    return True


# ---------- Main ----------


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish the rendered Valky reel.")
    parser.add_argument("--dry-run", action="store_true", help="Upload nothing; print what would be done.")
    parser.add_argument("--metrics", action="store_true", help="Only run the metrics sync.")
    parser.add_argument("--only", choices=["youtube", "instagram"], help="Publish to one network.")
    args = parser.parse_args()

    history = load_history()
    failures: list[str] = []

    if not args.metrics:
        try:
            with open(META, encoding="utf-8") as f:
                meta = json.load(f)
        except FileNotFoundError:
            print("Nothing to publish: output/reel.json not found (run render_story.py first).")
            return 0
        video = os.path.join(HERE, meta["video"])
        if not meta.get("publishable"):
            print("Not publishing: this reel was built from sample data or a fixture, or rendered as a draft.")
        elif not os.path.exists(video):
            failures.append(f"The video file is missing: {meta['video']}")
        else:
            entry = next((e for e in history if e.get("date") == meta.get("date")), None)
            if entry is None:
                entry = dict(meta["historyEntry"])
                history.append(entry)
            for network, upload, key in (("youtube", youtube_upload, "youtube_id"), ("instagram", instagram_publish, "instagram_id")):
                if args.only and args.only != network:
                    continue
                if entry.get(key):
                    print(f"{network}: already published today ({entry[key]}), not uploading again.")
                    continue
                if args.dry_run:
                    title = meta["youtube"]["title"] if network == "youtube" else meta["instagram"]["caption"][:80]
                    print(f"{network}: would upload {meta['video']} ({meta.get('seconds')}s) as \"{title}\"")
                    continue
                try:
                    entry[key] = upload(video, meta)
                    entry["published"] = True
                    print(f"{network}: published ({entry[key]}).")
                except Skip as note:
                    print(note)
                except (Failed, requests.RequestException, KeyError, ValueError) as error:
                    message = str(error) if isinstance(error, Failed) else f"{network}: unexpected {type(error).__name__}"
                    failures.append(message)
                    print(message)
                # Saved after each network, so a later failure cannot cause a duplicate upload on the retry.
                if not args.dry_run:
                    save_history(history)

    if (args.metrics or dt.date.today().weekday() == 6) and not args.dry_run:
        try:
            if sync_metrics(history):
                save_history(history)
        except (Failed, requests.RequestException, KeyError, ValueError) as error:
            message = str(error) if isinstance(error, Failed) else f"metrics: unexpected {type(error).__name__}"
            failures.append(message)
            print(message)

    return 1 if failures else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())
