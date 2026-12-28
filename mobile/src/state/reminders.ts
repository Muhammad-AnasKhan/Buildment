import { Platform } from "react-native";

// One reminder a day, set on the phone itself. No server and no push account is involved.

const ID = "daily-lesson";
const CHANNEL = "reminders";
/** Loaded only when used, so a phone that never sets a reminder never starts it. */
const load = () => import("expo-notifications");

export const remindersWork = true;

/** Returns false when the learner does not allow notifications. */
export async function setDailyReminder(hour: number): Promise<boolean> {
  const notifications = await load();
  if (Platform.OS === "android") {
    // This only names the reminder in the phone's settings. Expo Go cannot do it, and the reminder works without.
    await notifications
      .setNotificationChannelAsync(CHANNEL, { name: "Daily reminder", importance: notifications.AndroidImportance.DEFAULT })
      .catch(() => undefined);
  }
  const { granted } = await notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  if (!granted) return false;
  await notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: "Time for a short lesson", body: "Pick up where you left off." },
    trigger: { type: notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: CHANNEL },
  });
  return true;
}

export async function clearDailyReminder(): Promise<void> {
  await (await load()).cancelScheduledNotificationAsync(ID);
}
