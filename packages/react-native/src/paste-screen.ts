import { createElement, type ReactNode } from "react";
import { Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import type { Nolmu } from "./core";
import { NolmuPasteButton, type NolmuPasteButtonProps } from "./paste-button";
import type { NolmuLink } from "./types";

export type NolmuPasteScreenProps = {
  nolmu: Nolmu;
  /** Called with the resolved link after the person taps Paste. */
  onLink(link: NolmuLink): void;
  /** Called when the person taps Skip, or when the pasted text held no link for this app. Usually goes home. */
  onSkip(): void;
  /** The heading. Default: "Continue where you left off". */
  title?: string;
  /** The text under the heading. */
  message?: string;
  /** The label of the button that leaves without pasting. Default: "Skip". */
  skipLabel?: string;
  /** Shown above the title, for example your app icon or an illustration. */
  header?: ReactNode;
  /** The screen's background. Default: white. */
  backgroundColor?: string;
  /** The color of the title, message and Skip. Default: near black. */
  textColor?: string;
  /** Props for Apple's paste button: backgroundColor, foregroundColor, cornerStyle, displayMode, style. */
  buttonProps?: Omit<NolmuPasteButtonProps, "nolmu" | "onLink" | "onNoLink">;
  /** Extra styles for the screen, the title and the message. */
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  messageStyle?: StyleProp<TextStyle>;
};

/**
 * A ready-made full screen that brings back the link a person tapped before installing your app (iOS): a
 * title, a short message, Apple's system paste button and Skip. Every text and color can be changed.
 *
 * Show it after `checkDeferredLink()` returns `{ type: "needs-paste" }`, for example as an Expo Router screen:
 *
 * ```tsx
 * <NolmuPasteScreen nolmu={nolmu} onLink={(link) => router.replace(link.location)} onSkip={() => router.replace("/")} />
 * ```
 */
export function NolmuPasteScreen({
  nolmu,
  onLink,
  onSkip,
  title = "Continue where you left off",
  message = "Tap Paste to open what you tapped before installing the app.",
  skipLabel = "Skip",
  header,
  backgroundColor = "#FFFFFF",
  textColor = "#111111",
  buttonProps,
  style,
  titleStyle,
  messageStyle,
}: NolmuPasteScreenProps) {
  return createElement(
    View,
    {
      style: [{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor }, style],
    },
    header ? createElement(View, { style: { marginBottom: 24 } }, header) : null,
    createElement(
      Text,
      { accessibilityRole: "header", style: [{ fontSize: 24, fontWeight: "600", textAlign: "center", color: textColor }, titleStyle] },
      title,
    ),
    createElement(Text, { style: [{ fontSize: 15, textAlign: "center", marginTop: 8, color: textColor }, messageStyle] }, message),
    createElement(
      View,
      { style: { marginTop: 24 } },
      createElement(NolmuPasteButton, { ...buttonProps, nolmu, onLink, onNoLink: onSkip }),
    ),
    createElement(
      Pressable,
      { accessibilityRole: "button", onPress: onSkip, style: { marginTop: 8, paddingVertical: 12, paddingHorizontal: 16 } },
      createElement(Text, { style: { fontSize: 15, color: textColor } }, skipLabel),
    ),
  );
}
