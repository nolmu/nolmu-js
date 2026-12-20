// @nolmu/react-native: Nolmu deep links for Expo and React Native apps (https://docs.nolmu.com/docs/sdks/expo).

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Application from "expo-application";
import * as Clipboard from "expo-clipboard";
import { Linking, Platform } from "react-native";
import { createNolmuWith, type Nolmu, type NolmuOptions } from "./core";

export type { Nolmu, NolmuOptions } from "./core";
export type { DeferredLinkResult, NolmuLink, NolmuLinkSource, NolmuStorage } from "./types";
export { linkFromInstallReferrer, linkFromPastedText, nolmuSubdomain } from "./links";
export { NolmuPasteButton, type NolmuPasteButtonProps } from "./paste-button";
export { NolmuPasteScreen, type NolmuPasteScreenProps } from "./paste-screen";
export { useNolmuLinks } from "./hooks";

/**
 * Creates the Nolmu client for your app. Make one, at module level, and share it:
 *
 * ```ts
 * export const nolmu = createNolmu({ subdomain: "brewbird" });
 * ```
 */
export function createNolmu(options: NolmuOptions & { storage?: import("./types").NolmuStorage }): Nolmu {
  return createNolmuWith(
    {
      os: Platform.OS,
      getInitialURL: () => Linking.getInitialURL(),
      onURL(listener) {
        const sub = Linking.addEventListener("url", ({ url }) => listener(url));
        return () => sub.remove();
      },
      installReferrer: () => Application.getInstallReferrerAsync(),
      clipboardHasURL: () => Clipboard.hasUrlAsync(),
      storage: options.storage ?? AsyncStorage,
      fetch: globalThis.fetch.bind(globalThis),
    },
    options,
  );
}
