import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Screen } from "@/components/screen";
import { color, radius, touch } from "@/components/theme";
import { Button, Notice, T } from "@/components/ui";
import { WEB_URL } from "@/lib/config";
import { hourLabel, readReminder, REMINDER_HOURS, REMINDER_OFF, type Reminder } from "@/lib/reminder";
import { clearDailyReminder, remindersWork, setDailyReminder } from "@/state/reminders";
import { session, useSession } from "@/state/session";

const open = (path: string) => void WebBrowser.openBrowserAsync(`${WEB_URL}${path}`);

export default function ProfileScreen() {
  const now = useSession();
  const [leaving, setLeaving] = useState(false);
  if (now.status !== "signed-in") return null;

  return (
    <Screen inTabs>
      <T tone="heading">You</T>
      <View style={styles.card}>
        {now.user.name ? <T tone="title">{now.user.name}</T> : null}
        <T style={{ color: color.muted }}>{now.user.email}</T>
      </View>

      {remindersWork ? <DailyReminder /> : null}

      <View style={styles.card}>
        <Row label="Privacy" onPress={() => open("/legal/privacy")} />
        <Row label="Terms" onPress={() => open("/legal/terms")} />
      </View>

      <Button
        label="Sign out"
        kind="danger"
        busy={leaving}
        onPress={() => {
          setLeaving(true);
          // The next person on this phone should not get this learner's reminder.
          if (remindersWork) void AsyncStorage.removeItem(REMINDER_KEY).then(clearDailyReminder).catch(() => undefined);
          void session.signOut();
        }}
      />
      <T tone="small" style={styles.version}>
        Edorax {Constants.expoConfig?.version}
      </T>
    </Screen>
  );
}

const REMINDER_KEY = "edorax.reminder";

function DailyReminder() {
  const [reminder, setReminder] = useState<Reminder>(REMINDER_OFF);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(REMINDER_KEY).then((raw) => setReminder(readReminder(raw)), () => undefined);
  }, []);

  async function change(next: Reminder) {
    const before = reminder;
    setReminder(next);
    setProblem(null);
    try {
      if (!next.on) await clearDailyReminder();
      else if (!(await setDailyReminder(next.hour))) {
        setReminder({ ...next, on: false });
        return setProblem("Your phone blocks reminders from Edorax. Allow notifications for it in the phone's settings.");
      }
      await AsyncStorage.setItem(REMINDER_KEY, JSON.stringify(next));
    } catch {
      setReminder(before);
      setProblem("The reminder could not be saved. Try again.");
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <T tone="label">Daily reminder</T>
          <T tone="small">One a day, at the time you pick.</T>
        </View>
        <Switch accessibilityLabel="Daily reminder" value={reminder.on} onValueChange={(on) => void change({ ...reminder, on })} trackColor={{ true: color.cobalt, false: color.line }} thumbColor="#FFFFFF" />
      </View>
      {reminder.on ? (
        <View role="radiogroup" aria-label="Reminder time" style={styles.hours}>
          {REMINDER_HOURS.map((hour) => {
            const chosen = hour === reminder.hour;
            return (
              <Pressable key={hour} role="radio" aria-checked={chosen} onPress={() => void change({ on: true, hour })} style={[styles.hour, chosen && styles.hourOn]}>
                <T tone="label" style={chosen ? { color: "#FFFFFF" } : undefined}>
                  {hourLabel(hour)}
                </T>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {problem ? <Notice tone="error">{problem}</Notice> : null}
    </View>
  );
}

function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable role="link" onPress={onPress} style={styles.link}>
      <T tone="label" style={{ color: color.cobalt }}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: radius, padding: 16, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  hours: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hour: { minHeight: touch, minWidth: 68, alignItems: "center", justifyContent: "center", borderRadius: radius, borderWidth: 1, borderColor: color.line },
  hourOn: { backgroundColor: color.cobalt, borderColor: color.cobalt },
  link: { minHeight: touch, justifyContent: "center" },
  version: { textAlign: "center" },
});
