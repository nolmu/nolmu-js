import { useEffect, useRef } from "react";
import type { Nolmu } from "./core";
import type { NolmuLink } from "./types";

/**
 * Calls `onLink` for every Nolmu link the app receives while the component is mounted, including the one
 * that launched it. For React Navigation or your own navigation; with Expo Router use `redirectSystemPath`.
 *
 * ```tsx
 * useNolmuLinks(nolmu, (link) => navigation.navigate(...));
 * ```
 */
export function useNolmuLinks(nolmu: Nolmu, onLink: (link: NolmuLink) => void) {
  const latest = useRef(onLink);
  latest.current = onLink;
  useEffect(() => nolmu.subscribe((link) => latest.current(link)), [nolmu]);
}
