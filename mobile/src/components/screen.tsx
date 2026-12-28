import { useScrollToTop } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Keyboard, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MiniPlayer } from "./mini-player";
import { color, gutter, pageWidth } from "./theme";

type ViewRef = RefObject<ComponentRef<typeof View> | null>;
const ToTop = createContext<(view: ViewRef) => void>(() => undefined);

/** Scrolls a part of the page up to its top edge, so the keyboard does not cover what belongs to it. */
export const useToTop = () => useContext(ToTop);

function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return typing;
}

/**
 * A scrolling page with the small player at its foot. `inTabs` pages sit above the tab bar. `foot` stays at the
 * thumb while the page scrolls, and makes room for the keyboard.
 */
export function Screen({ children, inTabs, onRefresh, foot }: { children: ReactNode; inTabs?: boolean; onRefresh?: () => Promise<unknown>; foot?: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Tapping the tab you are on goes back to its top.
  useScrollToTop(scroll);
  const typing = useTyping();
  const at = useRef(0);
  const box = useRef<ComponentRef<typeof View>>(null);
  const toTop = useCallback((view: ViewRef) => {
    box.current?.measureInWindow((_x, top) => {
      view.current?.measureInWindow((_left, y) => scroll.current?.scrollTo({ y: Math.max(0, at.current + y - top - 12), animated: true }));
    });
  }, []);
  // Only a pull shows the spinner. Loading behind the page is nobody's business.
  const [pulled, setPulled] = useState(false);
  const refresh = () => {
    setPulled(true);
    void onRefresh?.().finally(() => setPulled(false));
  };
  return (
    <SafeAreaView style={styles.page} edges={inTabs ? ["top", "left", "right"] : ["left", "right", "bottom"]}>
      <View ref={box} style={styles.grow}>
        <ScrollView
          ref={scroll}
          onScroll={(event) => void (at.current = event.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={onRefresh ? <RefreshControl refreshing={pulled} onRefresh={refresh} tintColor={color.cobalt} colors={[color.cobalt]} /> : undefined}
        >
          <View style={styles.column}>
            <ToTop.Provider value={toTop}>{children}</ToTop.Provider>
          </View>
        </ScrollView>
      </View>
      {foot && !typing ? (
        <View style={styles.foot}>
          <View style={styles.footColumn}>{foot}</View>
        </View>
      ) : null}
      {typing ? null : <MiniPlayer />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  grow: { flex: 1 },
  content: { flexGrow: 1, alignItems: "center", padding: gutter, paddingBottom: 40 },
  column: { width: "100%", maxWidth: pageWidth, flexGrow: 1, gap: 28 },
  foot: { alignItems: "center", paddingHorizontal: gutter, paddingVertical: 10, backgroundColor: color.card, borderTopWidth: 1, borderTopColor: color.line },
  footColumn: { width: "100%", maxWidth: pageWidth },
});
