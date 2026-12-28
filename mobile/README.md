# Valky mobile app

The native (Android / iOS) Valky app, built with Expo and React Native. It sits beside the web app and shares its planning logic from `../lib` (fares, day scheduler, fee check, drive card), so both give the same answers.

## Run it on your phone

1. Install **Expo Go** on the phone (Play Store / App Store).
2. Put the phone and this computer on the same Wi-Fi.
3. In this folder:

   ```
   npm install
   npx expo start
   ```

4. Scan the QR code shown in the terminal with Expo Go (Android) or the Camera app (iPhone).

If Expo Go says the project needs a newer version, update Expo Go from the store.

## First launch

A new install opens the welcome flow, not Home:

1. **Welcome** – what Valky does, "Get Started" or "Continue without an account".
2. **Mobile number + code** – a 10-digit Indian number, the DPDP consent tick box, then a 6-digit code.
3. **Quick setup** – name, PG / hostel area, what you are looking for.
4. **Guide** – four cards, then Home.

"Delete My Data" in Profile returns the app to the welcome screen.

Real SMS needs a gateway: set `SMS_GATEWAY_URL` and `SMS_GATEWAY_KEY` on the server (see `.env.example` in the
project root). Until then the server runs in test mode and the code screen shows the code on an amber card that
says no SMS was sent. A code works for 5 minutes, allows 5 tries, and a new one can be asked for after 30 seconds
(at most 5 an hour per number).

## Connecting to the Valky server

Copy `.env.example` to `.env` and set the address of the running web app:

```
EXPO_PUBLIC_API_URL=http://192.168.1.9:3005
```

Use the computer's Wi-Fi address, not `localhost` (the phone cannot reach `localhost`). Restart `npx expo start` after changing it.

Without a server the app still works: sample walk-ins, day plan, fares, drive card, resume and Print Pack all run on the phone. The server adds the live approved feed, sign-in, referral codes and the AI reader for pasted posts.

## Checks

```
npm run typecheck
npx expo export --platform android
```

## Building an installable app

Use EAS Build (`npx eas-cli build -p android --profile preview`) with an Expo account. Before a store release, set `EXPO_PUBLIC_API_URL` to the public https address of the server.
