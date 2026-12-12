# @nolmu/react-native

Deep links for Expo and React Native apps with [Nolmu](https://nolmu.com). A link such as
`https://brewbird.nolmu.link/winter` opens the right screen in your app, installed or not.

- Receives Nolmu links on iOS (Universal Links) and Android (App Links).
- Resolves each link to the screen it opens and its parameters.
- Deferred links: Google Play's Install Referrer on Android, and Apple's system paste button on iOS
  (no "Allow Paste" prompt, no fingerprinting).
- An Expo config plugin that registers your Nolmu domains.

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
import { NolmuPasteButton } from "@nolmu/react-native";

const result = await nolmu.checkDeferredLink();
if (result.type === "found") router.replace(result.link.location); // Android: from the Install Referrer
if (result.type === "needs-paste") router.replace("/continue");    // iOS: show the paste button

// app/continue.tsx
<NolmuPasteButton
  nolmu={nolmu}
  onLink={(link) => router.replace(link.location)}
  onNoLink={() => router.replace("/")}
/>
```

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
| `<NolmuPasteButton nolmu onLink onNoLink />` | Apple's system paste button (iOS 16+). |

Link parameters come partly from the shared link, which anyone can edit: check them before acting on them.

Requirements: Expo SDK 50 or later (or React Native 0.72+ with Expo modules), iOS 15, Android API 24.

## License

MIT
