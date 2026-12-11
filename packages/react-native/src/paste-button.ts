import { ClipboardPasteButton, isPasteButtonAvailable, type ClipboardPasteButtonProps } from "expo-clipboard";
import { createElement, useState } from "react";
import type { Nolmu } from "./core";
import type { NolmuLink } from "./types";

export type NolmuPasteButtonProps = Omit<ClipboardPasteButtonProps, "onPress" | "acceptedContentTypes"> & {
  nolmu: Nolmu;
  /** Called with the link the person pasted, already resolved. */
  onLink(link: NolmuLink): void;
  /** Called when the pasted text held no link for this app, or it couldn't be resolved. */
  onNoLink?(): void;
};

/**
 * Apple's system paste button (iOS 16+). Tapping it hands over the link the person copied on Nolmu's page
 * before installing, with no "Allow Paste" prompt. Renders nothing where the system button isn't available
 * (Android, older iOS): show your own "continue" button there.
 *
 * Show it after `checkDeferredLink()` returns `{ type: "needs-paste" }`.
 */
export function NolmuPasteButton({ nolmu, onLink, onNoLink, style, ...rest }: NolmuPasteButtonProps) {
  const [busy, setBusy] = useState(false);
  if (!isPasteButtonAvailable) return null;
  return createElement(ClipboardPasteButton, {
    ...rest,
    acceptedContentTypes: ["plain-text"],
    style: [{ width: 220, height: 50 }, style],
    onPress: async (data) => {
      if (busy || data.type !== "text") return;
      setBusy(true);
      try {
        const link = await nolmu.handlePastedText(data.text);
        if (link) onLink(link);
        else onNoLink?.();
      } finally {
        setBusy(false);
      }
    },
  });
}
