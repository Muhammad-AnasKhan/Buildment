import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";

/** How much of the page the keyboard covers, above the phone's own bottom bar. Nothing while it is closed. */
export function useKeyboard(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", (event) => setHeight(event.endCoordinates.height));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/** Android draws the keyboard over the app and moves nothing out of its way, so a page has to end above it. */
export const COVERS = Platform.OS === "android";

/** Ends its page where the keyboard begins. Goes inside a safe area that keeps clear of the bottom edge. */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const height = useKeyboard();
  if (COVERS) return <View style={[styles.page, { paddingBottom: height }]}>{children}</View>;
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ page: { flex: 1 } });
