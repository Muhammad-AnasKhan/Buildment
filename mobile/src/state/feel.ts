import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

// Small vibrations that answer a touch. A phone without them, or with them switched off, stays still.

const on = Platform.OS !== "web";
const android = Platform.OS === "android";
const quietly = (work: Promise<void>) => void work.catch(() => undefined);

export const feel = {
  /** A choice changed: a tab, a speed, an hour. */
  tick: () => on && quietly(android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick) : Haptics.selectionAsync()),
  /** Something started: a sound, a download. */
  press: () => on && quietly(android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Something was finished. */
  done: () => on && quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
