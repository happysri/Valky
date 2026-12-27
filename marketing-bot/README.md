# marketing-bot: the daily reel

Makes one vertical cartoon (1080×1920, 30 fps) a day about tomorrow's walk-ins, and can post
it as a YouTube Short and an Instagram Reel. Nothing here is part of the Valky app that users
see; it only talks to the app through one key-protected endpoint.

```
Valky app                          this folder                         GitHub Actions
POST /api/internal/         ->     render_story.py   ->  mp4    ->     publish_social.py
  daily-reel-script                (edge-tts voices,                   (YouTube, Instagram,
(live walk-ins + 3-step             Remotion render)                    history.json commit)
 Gemini chain + rules)
```

## What is in here

| Path | What it is |
| --- | --- |
| `brand_voice.md` | How the reels sound. Sent to the script writer on every run. Edit freely. |
| `history.json` | What was posted (angle, hook, cast, scenes, ids, views). The last 14 entries are sent with each request so nothing repeats. |
| `render_story.py` | Gets the script, records the voices, renders the video. |
| `publish_social.py` | Uploads the video; on Sundays refreshes view counts and marks the best hooks `high_retention`. |
| `make_assets.py` | Synthesises `assets/music/bg-beat.mp3` and `assets/sfx/*.mp3` from sine waves and noise. Original audio, nothing downloaded. |
| `src/components/ProceduralCharacter.tsx` | One SVG rig for every character: gender, hair, outfit, colours, skin tone, glasses, prop, facial hair, build; five mouth shapes for lip sync, blinking, ten emotions, walk and run cycles, gestures, sweat drops. |
| `src/components/AnimatedCast.tsx` | The house cast as presets on that rig: Raju, Priya, Karthik, Auto Anna, Gate Security. |
| `src/components/CartoonScenes.tsx` | Set pieces: auto-rickshaw with fare meter, Metro train, office gate with its board, print shop, tiffin stall, traffic. |
| `src/components/DynamicScene.tsx` | The nine places, weather and time of day, the camera, the floating Valky screen, the "Without Valky / With Valky" split. |
| `src/components/ValkyUI.tsx` | Phone screen, walk-in cards, speech bubbles, karaoke captions, sound-effect badges, end card. |
| `src/compositions/ValkyCartoonStory.tsx` | The four-act story. |
| `src/compositions/ValkyDailyReel.tsx` | A short card reel (hook, walk-in cards, captions, call to action) from the same script. |
| `fixtures/` | Sample scripts made by the app's built-in story engine with demonstration listings. They are marked `publishable: false`. |

## Run it on your computer

Needs Node 20+ and Python 3.11+. FFmpeg is optional: if it is not installed, the copy that
ships with Remotion is used.

```bash
cd marketing-bot
npm ci
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt      # macOS/Linux: .venv/bin/pip

# A sample, no API needed. Voices come from edge-tts (needs internet).
.venv/Scripts/python render_story.py --fixture fixtures/sample-script.json
# Fast silent draft at half size:
.venv/Scripts/python render_story.py --fixture fixtures/sample-script.json --no-voice --scale 0.5
# The short card reel:
.venv/Scripts/python render_story.py --fixture fixtures/sample-script.json --composition ValkyDailyReel

npm run studio        # preview and scrub in the browser
npm run typecheck
```

The video is written to `Exports/valky-story-reel.mp4` and copied to `output/daily-reel.mp4`.
A fixture render never touches `history.json` and is never publishable.

For the real script, the app must be running with `INGEST_API_KEY` and `GEMINI_API_KEY` set:

```bash
export INGEST_API_KEY=...            # the same value as on the server
export VALKY_REEL_SCRIPT_URL=https://your-domain/api/internal/daily-reel-script
python render_story.py
python publish_social.py --dry-run   # shows what would be uploaded
```

## The endpoint

`POST /api/internal/daily-reel-script` with header `x-api-key: <INGEST_API_KEY>` and a JSON
body `{ "brandVoice": "...", "history": [...] }` (optional: `city`, `angle`, `allowSample`).

It reads tomorrow's top verified walk-ins, Day-1 feedback and whether tomorrow is an off day,
then runs three Gemini steps: Creative Director (angle, hook, concept), Dialogue & Character
Designer (four acts, cast traits, lines), Packaging Editor (titles, captions, tags). The rules
that matter are enforced in code after each step, not just asked for in the prompt: no
photocopier brand names used as a verb, no fee-asking drives, no film lines, no brand names, no rupee amount
that is not in the data. The Valky screen and the walk-in cards are built from the data, never
written by the model. If Gemini fails twice, a built-in story is returned instead, so there is
always a script.

Answers: `401` wrong or missing key, `503` key or Gemini not configured, `429` over 60
requests an hour, `200` with the script.

## Publishing

Set these as repository secrets (Settings → Secrets and variables → Actions). Any network
whose secrets are missing is skipped; the run still succeeds.

| Secret | For |
| --- | --- |
| `INGEST_API_KEY` | Calling the script endpoint. Already set if the walk-in scraper runs. |
| `VALKY_REEL_SCRIPT_URL` | Full URL of the endpoint. Optional when `VALKY_INGEST_URL` is set: it is derived from it. |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` | YouTube Data API v3 upload. |
| `IG_ACCESS_TOKEN`, `IG_USER_ID` | Instagram Graph API Reels. |

The server itself needs `GEMINI_API_KEY` (and `INGEST_API_KEY`) in its own environment.

**YouTube.** Create an OAuth client of type "Desktop app" in Google Cloud, enable "YouTube
Data API v3", and obtain a refresh token for the channel with the scope
`https://www.googleapis.com/auth/youtube.upload` (add `yt-analytics.readonly` if you want
winners ranked by percentage watched instead of views). Two things to know: while the
OAuth consent screen is in "Testing", refresh tokens expire after 7 days, so publish the
consent screen; and uploads from an API project that has not passed YouTube's audit are
locked to private until it does. A video is a Short because it is vertical and under three
minutes; no special flag is needed.

**Instagram.** Needs a professional (Business or Creator) account, an app with
`instagram_content_publish`, and a long-lived token (they last about 60 days and must be
refreshed). Instagram normally downloads the video from a public address. The workflow
attaches the mp4 to a release named `reels` and passes that address, which works only when
this repository is public. When it is private, or when you run locally without
`REEL_PUBLIC_URL`, the script uploads the file directly to Instagram's resumable upload
address instead. If your token is an "Instagram login" token rather than a Facebook one, set
`IG_GRAPH_HOST=graph.instagram.com`.

**Metrics.** On Sundays (or with `--metrics`) the script reads the last week's Shorts, saves
`views` (and `retention` when available) into `history.json`, and marks the top two
`high_retention` when at least four reels were posted and they have at least 50 views. The
script writer then models new hooks on the shape of those winners.

## The schedule

`.github/workflows/auto-social-reels.yml` runs every day at 15:00 UTC (8:30 PM India time)
and can be started by hand, with an option to render without publishing. It renders,
publishes, commits `history.json` back to the branch, and keeps the mp4 as a run artifact for
7 days. Scheduled workflows run only from the default branch.

## What has and has not been tested

Tested on this machine: the script engine and the endpoint (with a stand-in for Gemini), the
studio type-check, the audio synthesis, edge-tts voices, and a full render of the sample.

Not tested, because they need your accounts: a live Gemini call, a YouTube upload, an
Instagram upload, the metrics sync, and the workflow itself. Start the workflow by hand with
"publish" unticked the first time and watch the render before letting it post.

## Things to know

- **Remotion licence.** Remotion is free for individuals and for companies of up to three
  people; larger companies need a paid licence. See remotion.dev/license.
- **Voices.** edge-tts uses Microsoft Edge's read-aloud voices over the internet without a
  key. It is an unofficial client: if the service changes or is unreachable, the reel is
  rendered without voices (captions and music only) rather than failing.
- **Sample data.** A script built from the app's demonstration listings carries
  `publishable: false`, shows a "SAMPLE DATA" tag on every frame, and is refused by
  `publish_social.py`.
- **Telugu on screen.** Captions and bubbles are Tenglish in Latin script. Telugu script is
  used only as the text the Telugu voices read, so no Telugu font is needed to render.
