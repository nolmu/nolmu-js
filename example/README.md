# Nolmu example for Expo

A small app that uses `@nolmu/react-native` with Nolmu's demo app `sdk-example.nolmu.link`. It shows the
last link it received and checks for a deferred link on the first launch.

```bash
npm install
npx expo run:android   # or: npx expo run:ios (on a Mac)
```

Universal Links and App Links need a development build; Expo Go can't open them. To make real links open
this app, register its bundle ID and signing fingerprint for your own Nolmu app and change `subdomain` in
`App.tsx` and `app.json`.
