"""One-time helper: prints a TELEGRAM_SESSION string for the optional Telegram API mode.

Run it on your own computer (it asks for your phone number and the login code):

    pip install telethon
    python scraper/make_session.py

The printed string gives full access to that Telegram account. Store it only as a
GitHub secret, and prefer a spare account over your personal one.
"""

from telethon.sessions import StringSession
from telethon.sync import TelegramClient

api_id = int(input("TELEGRAM_API_ID: ").strip())
api_hash = input("TELEGRAM_API_HASH: ").strip()

with TelegramClient(StringSession(), api_id, api_hash) as client:
    print("\nTELEGRAM_SESSION (keep it secret):\n")
    print(client.session.save())
