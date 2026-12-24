# Valky walk-in scraper

Every 2 hours, GitHub Actions runs `auto_ingest.py`. It reads new posts from the
Telegram channels and RSS feeds you list, asks Gemini to pull out the walk-in
drives, drops anything that asks candidates for money, and sends the rest to
Valky's `/api/ingest-walkins` endpoint. Drives arrive as **pending**: students
see one only after you approve it at `/admin/queue`. Anything that mentions a
registration fee, deposit or training charge is quarantined there instead. Valky
ignores drives it already has (same company, date and area), and a post it has
read before is not sent to Gemini again.

## Setup (about 2 minutes)

### 1. Choose your sources

Edit `scraper/sources.json` and commit it:

```json
{
  "telegram_channels": ["channel_username_1", "channel_username_2"],
  "rss_feeds": ["https://example.com/jobs/feed"]
}
```

Use the public username of each channel (the part after `t.me/`). Private
channels and invite links will not work. The run fails with a clear message
while both lists are empty.

### 2. Add the secrets

In your GitHub repository: **Settings → Secrets and variables → Actions → New repository secret**. Add these three:

| Secret | Value |
| --- | --- |
| `GEMINI_API_KEY` | A key from <https://aistudio.google.com/apikey> |
| `VALKY_INGEST_URL` | `https://<your-valky-domain>/api/ingest-walkins` |
| `INGEST_API_KEY` | The same value as `INGEST_API_KEY` on the Valky server |

To create a new ingest key, run this and set the result in both places:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Run it once

**Actions → Daily walk-ins → Run workflow.** Open the run log; a healthy run ends like this:

```
14 new post(s) in the last 3 hour(s)
  dropped 'QuickHire': asks for a fee or deposit
5 drive(s) extracted, 1 dropped
  telegram:channel_username_1: 4 new, 1 already listed, 0 rejected
```

After that it runs on its own every 2 hours.

## Optional: read through the Telegram API

By default the script reads each channel's public preview page
(`https://t.me/s/<channel>`), which needs no Telegram account. That page shows
only about the 20 latest posts and hides channels that have disabled previews.

To read through the Telegram API instead, add **all three** of these secrets:

| Secret | Value |
| --- | --- |
| `TELEGRAM_API_ID` | From <https://my.telegram.org> → API development tools |
| `TELEGRAM_API_HASH` | Same page |
| `TELEGRAM_SESSION` | Printed by `python scraper/make_session.py` on your own computer |

The API ID and hash alone are not enough: Telegram requires a logged-in
account, and GitHub Actions cannot type a login code. `make_session.py` logs in
once and prints a session string to store as the third secret. That string
gives full access to the account, so use a spare account, not your personal one.

## Run it on your computer

```
pip install -r scraper/requirements.txt
set GEMINI_API_KEY=...            (PowerShell: $env:GEMINI_API_KEY = "...")
python scraper/auto_ingest.py --dry-run
```

`--dry-run` prints the JSON it would send and posts nothing. Without the flag,
also set `VALKY_INGEST_URL` and `INGEST_API_KEY`.

If every request fails with `CERTIFICATE_VERIFY_FAILED` on Windows, an antivirus
or office proxy is inspecting HTTPS. Run `pip install pip-system-certs` and try again.

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `LOOKBACK_HOURS` | `3` | How far back to read. Slightly more than the 2-hour schedule, so nothing is missed when a run starts late. |
| `GEMINI_MODEL` | `gemini-flash-latest` | Gemini model used for extraction. |

## What Gemini extracts, and what Valky stores

| Gemini field | Sent to Valky as |
| --- | --- |
| `companyName` | `company` |
| `role` | `role` |
| `category` | `roleType` (`it`, `nonit`, `voice`, `finance`) |
| `date` | `date` |
| `timeSlot` | `startTime`, `endTime` |
| `area` | `area` |
| `landmark` | `landmark` |
| `requiredSkills` | `skills` |
| `isDirectCompany` | not sent (see below) |
| `asksForPayment` | not sent; the drive is dropped when true |

`isDirectCompany` is a guess made from a forwarded message, so it is not used to
show the "Direct Company" badge. Only an admin can mark a drive verified.

A drive is dropped when:

- Gemini flags it as asking for money, or the post itself mentions a registration, security, training or joining fee or a deposit.
- The date is in the past or more than 60 days ahead.
- The company, role, area or start time is missing or unreadable.

## Cost

- **GitHub Actions:** free and unlimited on public repositories. On a private repository each run uses about a minute of the 2,000 free minutes per month; 12 runs a day comes to roughly 360.
- **Gemini:** one request per 20 posts, within the free tier at this volume. Google's free-tier limits change, so check them if runs start failing with HTTP 429.
- GitHub pauses scheduled workflows after 60 days without repository activity. Re-enable it from the Actions tab if that happens.
