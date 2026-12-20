# @nolmu/react-native

Deep links for Expo and React Native apps, from [Nolmu](https://nolmu.com). A link such as
`https://brewbird.nolmu.link/winter` opens the screen it points to, whether the app is installed or not.

- Receives Nolmu links on iOS (Universal Links) and Android (App Links).
- Turns each link into the screen it opens and its parameters, ready for Expo Router or React Navigation.
- Deferred links: when someone installs the app from a link, the first launch opens that link. Android
  uses Google Play's Install Referrer. iOS uses Apple's system paste button, which shows no "Allow Paste"
  prompt. Neither uses fingerprinting.
- An Expo config plugin that registers your Nolmu domains for both platforms.

Nolmu replaces Firebase Dynamic Links, which Google shuts down on 11 January 2027. The free plan covers 2 apps
and 25,000 clicks a month, and paid plans start at $9 a month for every app you ship.

**Status:** 0.2.0, checked with an Expo example app (prebuild and Metro bundles for iOS and Android). The API may still change before 1.0.

Full guide: https://docs.nolmu.com/docs/sdks/expo

## Install

```bash
npx expo install @nolmu/react-native expo-application expo-clipboard @react-native-async-storage/async-storage
```

Add the plugin to `app.json` with your app's Nolmu subdomain, then rebuild the app
(`npx expo prebuild` or an EAS build). Expo Go can't open Universal Links or App Links: use a development
build.

```json
{
  "expo": {
    "plugins": [["@nolmu/react-native", { "subdomain": "brewbird" }]]
  }
}
```

The plugin adds `applinks:brewbird.nolmu.link` and `applinks:brewbird.nlmu.link` for iOS, and a verified
App Links filter for both hosts on Android. Add your iOS Team ID and bundle ID, and your Android package
and signing fingerprints, in the Nolmu dashboard under the app's **Settings**.

## Create the client

```ts
// nolmu.ts
import { createNolmu } from "@nolmu/react-native";

export const nolmu = createNolmu({ subdomain: "brewbird" });
```

## With Expo Router

Expo Router hands every incoming link to `app/+native-intent.tsx`. Nolmu links become the screen they
open; everything else passes through:

```ts
// app/+native-intent.tsx
import { nolmu } from "../nolmu";

export const redirectSystemPath = nolmu.redirectSystemPath;
```

A link to `/winter` stored with the screen `offers/winter` and the value `campaign=winter` opens
`/offers/winter?campaign=winter`.

## With React Navigation or your own navigation

```tsx
import { useNolmuLinks } from "@nolmu/react-native";

function LinkHandler() {
  const navigation = useNavigation();
  useNolmuLinks(nolmu, (link) => {
    // link.appPath "offers/winter", link.params { campaign: "winter" }, link.location "/offers/winter?campaign=winter"
    navigation.navigate("Offer", { id: link.appPath.split("/")[1], ...link.params });
  });
  return null;
}
```

## Deferred links (opened before install)

Call `checkDeferredLink` once on startup. Only the first launch after install can find a link.

```tsx
import { NolmuPasteScreen } from "@nolmu/react-native";

const result = await nolmu.checkDeferredLink();
if (result.type === "found") router.replace(result.link.location); // Android: from the Install Referrer
if (result.type === "needs-paste") router.replace("/continue");    // iOS: show the paste screen

// app/continue.tsx: the ready-made screen; every text and color can be changed
<NolmuPasteScreen
  nolmu={nolmu}
  onLink={(link) => router.replace(link.location)}
  onSkip={() => router.replace("/")}
  title="Your invite is waiting"
/>
```

To build your own screen instead, put `NolmuPasteButton` (Apple's system paste button) in it.

On iOS, Nolmu's page copies the link before sending people to the App Store. Apple's system paste button
hands it over with one tap and no permission prompt. `NolmuPasteButton` renders nothing where that
button isn't available (Android, iOS before 16), so show your own "continue" button there too.

## API

| Call | Does |
| --- | --- |
| `createNolmu({ subdomain, domains?, timeout?, storage? })` | The client. `domains`: the app's own domains from the Nolmu dashboard, like `["links.brewbird.app"]`. `storage` defaults to AsyncStorage. |
| `nolmu.redirectSystemPath` | For Expo Router's `+native-intent.tsx`. |
| `nolmu.subscribe(listener)` / `useNolmuLinks(nolmu, listener)` | Every resolved link, including the launch link. |
| `nolmu.checkDeferredLink()` | `{ type: "found", link }`, `{ type: "needs-paste" }` or `{ type: "none" }`. |
| `nolmu.resolve(url)` | Resolve any link yourself; `null` when it isn't yours, is unknown or offline. Never throws. |
| `nolmu.handlePastedText(text)` | Resolve pasted text and deliver it to listeners. |
| `<NolmuPasteScreen nolmu onLink onSkip />` | A ready-made full paste screen: `title`, `message`, `skipLabel`, `header`, `backgroundColor`, `textColor`, `buttonProps`, styles. |
| `<NolmuPasteButton nolmu onLink onNoLink />` | Apple's system paste button (iOS 16+). |

Link parameters come partly from the shared link, and anyone can edit a URL, so check them before you act
on them.

Requirements: Expo SDK 50 or later (or React Native 0.72+ with Expo modules), iOS 15, Android API 24.

## What it doesn't do

The SDK opens links and finds the link behind a new install. It doesn't create links: use the dashboard,
or [`@nolmu/api`](https://www.npmjs.com/package/@nolmu/api) from your server. It collects no analytics,
advertising IDs or device fingerprints; Nolmu counts clicks on its own servers.

## Support and security

Questions and bugs: [GitHub issues](https://github.com/nolmu/nolmu-js/issues) or support@nolmu.com.
Report security problems privately to support@nolmu.com (see https://nolmu.com/security).

## License

Released under the [MIT License](https://github.com/nolmu/nolmu-js/blob/main/packages/react-native/LICENSE).
Copyright (c) 2026 Tahir Alvi (Nolmu).

You can use, change and ship this package in free and commercial apps. If you share the source or a
modified copy, keep the copyright notice and the license text with it. The software comes with no
warranty.

The license covers this code only. It gives no rights to the Nolmu name or logo, and the Nolmu service it
connects to is covered by the [Terms of Service](https://nolmu.com/terms).
