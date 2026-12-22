# Nolmu example for Expo

A one-screen app that uses `@nolmu/react-native`. It shows the last Nolmu link it received (the screen it
opens, how it arrived and the full link) and checks for a deferred link on the first launch. The code is in
[`App.tsx`](App.tsx), about 50 lines.

## Run it with your own Nolmu app

Universal Links and App Links need a development build; Expo Go can't open them. The example is set up for
Nolmu's test subdomain `sdk-example`, which only verifies our own signing keys, so point it at an app of yours:

1. Create an app in the [Nolmu dashboard](https://app.nolmu.com) (free for 2 apps) and note its subdomain,
   for example `myapp` for `myapp.nolmu.link`.
2. In the app's settings, enter the example's bundle ID and Team ID (iOS) and package name
   (`com.nolmu.example`, or your own) and SHA-256 fingerprint (Android).
3. Replace `sdk-example` with your subdomain in `App.tsx` and in the plugin options in `app.json`.
4. Create a link in the dashboard, for example `/winter` opening `offers/winter`.
5. Build and run it on a phone:

```bash
npm install
npx expo run:android   # or: npx expo run:ios (on a Mac)
```

The full setup is in the [Expo guide](https://docs.nolmu.com/docs/sdks/expo).

## What to expect

| You do | The app shows |
|---|---|
| Tap `https://myapp.nolmu.link/winter` in Notes, Messages or WhatsApp with the app installed | `/offers/winter?campaign=winter`, with `from app-link` and the full link |
| Tap the same link with the app closed | The app starts and shows the same link |
| iOS: uninstall, tap the link, install the build again, open the app | The paste button; tap it to get the link |
| Android: uninstall, tap the link, install from Google Play (an internal testing track works), open the app | The link, `from install-referrer`. Builds installed with `expo run` show `None yet` |

## When a link opens the browser instead of the app

- **iOS:** the bundle ID and Team ID in the dashboard must match the build. Apple caches the association file,
  so after a change, delete the app and install it again. Tap links from another app, not Safari's address bar.
- **Android:** the SHA-256 fingerprint in the dashboard must be the one the build is signed with (debug and
  release keys differ). Check with `adb shell pm get-app-links <package>`.
- **Both:** the dashboard's setup checks for your app list what is missing.

More fixes: [Universal Links and App Links not working](https://nolmu.com/blog/universal-links-app-links-not-working).
