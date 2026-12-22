## 0.2.1

- A lookup that fails to connect is sent once more. A connection left over from before the app was in the
  background can be dead, and the link then opened the home screen although the phone was online.

## 0.2.0

- `NolmuPasteScreen`: a ready-made full screen for the iOS fresh-install step (title, message, Apple's Paste
  button and Skip). Change any text, the colors, the Paste button's look and the space above the title.
- Lookups send how the link arrived (`source`) and the platform (`platform`), so Nolmu counts an app open
  once and for the right device. No change to your code.

## 0.1.0

- First release on npm.
- `createNolmu`, `useNolmuLinks`, `redirectSystemPath` for Expo Router, `checkDeferredLink` (Android Install Referrer, iOS paste button) and `NolmuPasteButton`.
- `domains` option for links on the app's own domains.
- Expo config plugin that registers the app's Nolmu domains.
