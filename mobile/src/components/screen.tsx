import { useScrollToTop } from "expo-router";
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MiniPlayer } from "./mini-player";
import { color, gutter, pageWidth } from "./theme";

/**
 * A scrolling page with the small player at its foot. `inTabs` pages sit above the tab bar. `foot` stays at the
 * thumb while the page scrolls.
 */
export function Screen({ children, inTabs, onRefresh, foot }: { children: ReactNode; inTabs?: boolean; onRefresh?: () => Promise<unknown>; foot?: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Tapping the tab you are on goes back to its top.
  useScrollToTop(scroll);
  // Only a pull shows the spinner. Loading behind the page is nobody's business.
  const [pulled, setPulled] = useState(false);
  const refresh = () => {
    setPulled(true);
    void onRefresh?.().finally(() => setPulled(false));
  };
  return (
    <SafeAreaView style={styles.page} edges={inTabs ? ["top", "left", "right"] : ["left", "right", "bottom"]}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={onRefresh ? <RefreshControl refreshing={pulled} onRefresh={refresh} tintColor={color.cobalt} colors={[color.cobalt]} /> : undefined}
      >
        <View style={styles.column}>{children}</View>
      </ScrollView>
      {foot ? (
        <View style={styles.foot}>
          <View style={styles.footColumn}>{foot}</View>
        </View>
      ) : null}
      <MiniPlayer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  content: { flexGrow: 1, alignItems: "center", padding: gutter, paddingBottom: 40 },
  column: { width: "100%", maxWidth: pageWidth, flexGrow: 1, gap: 28 },
  foot: { alignItems: "center", paddingHorizontal: gutter, paddingVertical: 10, backgroundColor: color.card, borderTopWidth: 1, borderTopColor: color.line },
  footColumn: { width: "100%", maxWidth: pageWidth },
});
