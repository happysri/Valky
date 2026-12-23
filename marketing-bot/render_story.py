"""
Builds today's reel.

  1. Gets the script: from Valky's /api/internal/daily-reel-script (sending brand_voice.md and the
     last 14 entries of history.json), or from a fixture file.
  2. Records every line with edge-tts in that character's voice, keeping the word timings.
  3. Renders the cartoon with Remotion, which mixes the voices, the sound effects and the music
     bed (assets/music/bg-beat.mp3 at 15%) into the video.
  4. Writes Exports/valky-story-reel.mp4, output/daily-reel.mp4 and output/reel.json, and
     records the reel in history.json so tomorrow's script does not repeat it.

Usage:
    python render_story.py                                   # live script from the API
    python render_story.py --fixture fixtures/sample-script.json   # no API, no history entry
    python render_story.py --fixture ... --no-voice          # silent timing, for a quick look

Environment (live mode):
    INGEST_API_KEY          the same secret the ingest endpoint uses
    VALKY_REEL_SCRIPT_URL   full URL of the endpoint; or VALKY_INGEST_URL, from which it is derived
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import shutil
import sys
import time

from studio_tools import ASSETS, HERE, find_tool, npx, run

HISTORY = os.path.join(HERE, "history.json")
BRAND_VOICE = os.path.join(HERE, "brand_voice.md")
GENERATED = os.path.join(ASSETS, "generated")
OUTPUT = os.path.join(HERE, "output")
EXPORTS = os.path.join(HERE, "Exports")

HISTORY_SENT = 14
HISTORY_KEPT = 120
MUSIC = "music/bg-beat.mp3"
MUSIC_VOLUME = 0.15
VOICES = {"te-IN-MohanNeural", "te-IN-ShrutiNeural", "en-IN-PrabhatNeural", "en-IN-NeerjaNeural"}


# ---------- Script ----------


def read_history() -> list[dict]:
    try:
        with open(HISTORY, encoding="utf-8") as f:
            data = json.load(f)
        return [e for e in data if isinstance(e, dict)] if isinstance(data, list) else []
    except FileNotFoundError:
        return []
    except json.JSONDecodeError as error:
        sys.exit(f"history.json is not valid JSON ({error}). Fix or reset it to [] before running.")


def write_history(entries: list[dict]) -> None:
    with open(HISTORY, "w", encoding="utf-8", newline="\n") as f:
        json.dump(entries[-HISTORY_KEPT:], f, ensure_ascii=False, indent=2)
        f.write("\n")


def endpoint() -> str:
    direct = os.environ.get("VALKY_REEL_SCRIPT_URL", "").strip()
    if direct:
        return direct
    ingest = os.environ.get("VALKY_INGEST_URL", "").strip()
    if "/api/" in ingest:
        return ingest.split("/api/")[0].rstrip("/") + "/api/internal/daily-reel-script"
    sys.exit("Set VALKY_REEL_SCRIPT_URL (or VALKY_INGEST_URL) to reach the script endpoint, or pass --fixture.")


def fetch_script(args: argparse.Namespace) -> dict:
    import requests

    key = os.environ.get("INGEST_API_KEY", "").strip()
    if not key:
        sys.exit("INGEST_API_KEY is not set. It is required to call the script endpoint.")
    with open(BRAND_VOICE, encoding="utf-8") as f:
        brand_voice = f.read()
    body: dict = {"brandVoice": brand_voice, "history": read_history()[-HISTORY_SENT:]}
    if args.city:
        body["city"] = args.city
    if args.angle:
        body["angle"] = args.angle
    if args.allow_sample:
        body["allowSample"] = True
    url = endpoint()
    try:
        response = requests.post(url, json=body, headers={"x-api-key": key}, timeout=150)
    except requests.RequestException as error:
        sys.exit(f"Could not reach the script endpoint: {type(error).__name__}")
    if response.status_code != 200:
        # The body of an error is short JSON from our own API; the key is never echoed back.
        sys.exit(f"The script endpoint answered {response.status_code}: {response.text[:300]}")
    return response.json()


def check_script(script: dict) -> None:
    """The renderer trusts these fields; stop early with a clear message if one is missing."""
    for field in ("acts", "cast", "overlay", "cards", "hook", "cta", "compare", "stats", "historyEntry", "youtube", "instagram"):
        if field not in script:
            sys.exit(f"The script has no '{field}'. Is the endpoint the current version (script version 3)?")
    if len(script["acts"]) != 4:
        sys.exit("The script must have exactly four acts.")
    for member in script["cast"]:
        if member.get("voice") not in VOICES:
            sys.exit(f"Unknown voice for {member.get('name')}: {member.get('voice')}")


# ---------- Voices ----------


def speakable(text: str, language: str) -> str:
    """Spells out what a voice reads badly: the rupee sign, and the bullet in the call to action."""
    unit = "రూపాయలు" if language == "telugu" else "rupees"
    text = re.sub(r"₹\s*([0-9][0-9,]*)", lambda m: f"{m.group(1).replace(',', '')} {unit}", text)
    return text.replace("•", ",").replace("→", " to ").strip()


async def speak(text: str, member: dict, path: str) -> list[dict]:
    """Records one line to `path` (mp3) and returns its word timings in seconds."""
    import edge_tts

    talk = edge_tts.Communicate(text, member["voice"], rate=member.get("rate", "+0%"), pitch=member.get("pitch", "+0Hz"), boundary="WordBoundary")
    words: list[dict] = []
    with open(path, "wb") as f:
        async for chunk in talk.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 10_000_000
                words.append({"text": chunk["text"], "start": round(start, 3), "end": round(start + chunk["duration"] / 10_000_000, 3)})
    if os.path.getsize(path) == 0:
        raise RuntimeError("the voice service returned no audio")
    # "135 rupees" is one word on screen ("₹135"): join the pair so captions stay in step with the voice.
    joined: list[dict] = []
    for word in words:
        if joined and word["text"] in ("rupees", "రూపాయలు") and joined[-1]["text"].isdigit():
            joined[-1] = {**joined[-1], "end": word["end"]}
        else:
            joined.append(word)
    return joined


def duration_of(path: str) -> float:
    done = run([find_tool("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path])
    return float(done.stdout.strip())


def record_voices(script: dict) -> list[dict] | None:
    """One audio file per line. Returns None (silent reel, estimated timing) if the voice service cannot be used."""
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print("edge-tts is not installed (pip install -r requirements.txt): rendering without voices.")
        return None

    shutil.rmtree(GENERATED, ignore_errors=True)
    os.makedirs(GENERATED, exist_ok=True)
    cast = {member["id"]: member for member in script["cast"]}
    tracks: list[dict] = []
    for a, act in enumerate(script["acts"]):
        for l, line in enumerate(act["lines"]):
            member = cast[line["speaker"]]
            name = f"line-{a + 1}-{l + 1}.mp3"
            path = os.path.join(GENERATED, name)
            text = speakable(line.get("tts") or line["dialogue"], member.get("language", "english"))
            error: Exception | None = None
            for attempt in range(3):  # the service sometimes drops a connection; a short wait usually clears it
                try:
                    words = asyncio.run(speak(text, member, path))
                    error = None
                    break
                except Exception as problem:  # network, service change, bad voice
                    error = problem
                    time.sleep(2 * (attempt + 1))
            if error is not None:  # still failing: no voices today
                print(f"Voice recording failed on act {a + 1}, line {l + 1} ({type(error).__name__}: {error}). Rendering without voices.")
                shutil.rmtree(GENERATED, ignore_errors=True)
                return None
            tracks.append({"act": a, "line": l, "file": f"generated/{name}", "duration": round(duration_of(path), 3), "words": words})
            print(f"  voice {member['voice']:<20} {tracks[-1]['duration']:5.2f}s  {line['dialogue'][:60]}")
    return tracks


# ---------- Render ----------


def render(props_path: str, composition: str, out_path: str, scale: float) -> None:
    command = [npx(), "remotion", "render", "src/index.ts", composition, out_path, f"--props={props_path}", "--log=error"]
    if scale != 1:
        command.append(f"--scale={scale}")
    run(command, cwd=HERE)


def main() -> None:
    parser = argparse.ArgumentParser(description="Render today's Valky reel.")
    parser.add_argument("--fixture", help="Render this script file instead of calling the API (nothing is recorded in history.json).")
    parser.add_argument("--no-voice", action="store_true", help="Skip edge-tts; timing is estimated from the text.")
    parser.add_argument("--composition", default="ValkyCartoonStory", choices=["ValkyCartoonStory", "ValkyDailyReel"])
    parser.add_argument("--scale", type=float, default=1.0, help="Output scale, e.g. 0.5 for a fast draft.")
    parser.add_argument("--city", help="City hub for the live script, e.g. Hyderabad.")
    parser.add_argument("--angle", help="Force one angle for the live script.")
    parser.add_argument("--allow-sample", action="store_true", help="Let the API use demonstration listings (the reel is then marked not publishable).")
    parser.add_argument("--skip-render", action="store_true", help="Stop after writing output/props.json.")
    args = parser.parse_args()

    os.makedirs(OUTPUT, exist_ok=True)
    os.makedirs(EXPORTS, exist_ok=True)

    if args.fixture:
        with open(args.fixture, encoding="utf-8") as f:
            script = json.load(f)
        print(f"Script: fixture {args.fixture}")
    else:
        script = fetch_script(args)
        print(f"Script: {script.get('generator')} · {script.get('angleLabel')} · \"{script.get('hook')}\"")
    check_script(script)
    for warning in script.get("warnings", []):
        print(f"  note: {warning}")

    music = MUSIC if os.path.exists(os.path.join(ASSETS, MUSIC)) else None
    if not music:
        print("assets/music/bg-beat.mp3 is missing (run make_assets.py): rendering without music.")
    has_sfx = os.path.isdir(os.path.join(ASSETS, "sfx")) and bool(os.listdir(os.path.join(ASSETS, "sfx")))

    voice = None if args.no_voice or args.composition != "ValkyCartoonStory" else record_voices(script)
    props = {"script": script, "voice": voice, "audio": {"music": music, "musicVolume": MUSIC_VOLUME, "sfx": has_sfx}}
    props_path = os.path.join(OUTPUT, "props.json")
    with open(props_path, "w", encoding="utf-8") as f:
        json.dump(props, f, ensure_ascii=False)
    if args.skip_render:
        print(f"Wrote {props_path}")
        return

    story = os.path.join(EXPORTS, "valky-story-reel.mp4" if args.composition == "ValkyCartoonStory" else "valky-daily-reel.mp4")
    print(f"Rendering {args.composition} ...")
    render(props_path, args.composition, story, args.scale)
    daily = os.path.join(OUTPUT, "daily-reel.mp4")
    shutil.copyfile(story, daily)
    seconds = duration_of(daily)

    publishable = bool(script.get("publishable")) and not args.fixture and args.scale == 1
    meta = {
        "video": "output/daily-reel.mp4",
        "seconds": round(seconds, 2),
        "voiced": voice is not None,
        "publishable": publishable,
        "date": script.get("postDate"),
        "angle": script.get("angle"),
        "hook": script.get("hook"),
        "youtube": script["youtube"],
        "instagram": script["instagram"],
        "historyEntry": script["historyEntry"],
    }
    with open(os.path.join(OUTPUT, "reel.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    if args.fixture:
        print("Fixture render: history.json left untouched.")
    else:
        # Recorded even when nothing is published, so the next script still avoids this angle and hook.
        history = read_history()
        entry = dict(script["historyEntry"])
        entry["published"] = False
        history = [e for e in history if e.get("date") != entry.get("date")] + [entry]
        write_history(history)
        print(f"history.json: recorded {entry.get('date')} ({entry.get('angle')}).")

    print(f"Done: {story} and {daily} ({seconds:.1f}s, {'voiced' if voice else 'silent'}, {'publishable' if publishable else 'NOT for publishing'}).")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main()
