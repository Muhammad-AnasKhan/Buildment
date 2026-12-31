import type { ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { VERSION } from "@/lib/config";
import { lastSeen } from "@/state/last-seen";
import { color, gutter } from "./theme";
import { Button, Empty, T } from "./ui";

/** A screen that broke. Its last line is for whoever reports it. */
export function Broken({ error, retry }: ErrorBoundaryProps) {
  // It can break before the first screen, while the opening picture still covers everything.
  useEffect(() => void SplashScreen.hideAsync().catch(() => undefined), []);
  // The saved copy of a page may be what broke it, and would break it again.
  const again = () => void lastSeen.clear().finally(() => void retry());
  return (
    <View style={styles.page}>
      <Empty title="Something broke in the app" text="Your progress is safe. Try again, and if it keeps happening, send us a picture of this page." mood="sleep" action={<Button label="Try again" onPress={again} />} />
      <T tone="small" selectable style={styles.detail}>
        {VERSION}: {error.message.slice(0, 200)}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", padding: gutter, gap: 24, backgroundColor: color.paper },
  detail: { textAlign: "center" },
});
