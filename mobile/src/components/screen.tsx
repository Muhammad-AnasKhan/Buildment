import type { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MiniPlayer } from "./mini-player";
import { color, gutter, pageWidth } from "./theme";

/** A scrolling page with the small player at its foot. `inTabs` pages sit above the tab bar. */
export function Screen({ children, inTabs, onRefresh, refreshing = false }: { children: ReactNode; inTabs?: boolean; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <SafeAreaView style={styles.page} edges={inTabs ? ["top", "left", "right"] : ["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.cobalt} colors={[color.cobalt]} /> : undefined}
      >
        <View style={styles.column}>{children}</View>
      </ScrollView>
      <MiniPlayer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  content: { flexGrow: 1, alignItems: "center", padding: gutter, paddingBottom: 40 },
  column: { width: "100%", maxWidth: pageWidth, flexGrow: 1, gap: 28 },
});
