import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { WEB_URL } from "@/lib/config";
import { color } from "./theme";

export type SavedLessonProps = {
  title: string;
  /** The finished page, from lib/lesson-text.ts. */
  html: string;
  onLink: (href: string) => void;
};

/** Only so that links inside a lesson have a site to start from. Nothing is loaded from here. */
const BASE = `${WEB_URL}/saved-lesson`;

/** A lesson from this phone. Scripts are off, and every link leaves through `onLink`. */
export function SavedLesson({ title, html, onLink }: SavedLessonProps) {
  return (
    <WebView
      source={{ html, baseUrl: BASE }}
      style={styles.page}
      accessibilityLabel={title}
      originWhitelist={["*"]}
      javaScriptEnabled={false}
      domStorageEnabled={false}
      allowFileAccess={false}
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url === BASE || url === "about:blank" || url.startsWith("data:")) return true;
        if (!url.startsWith(`${BASE}#`)) onLink(url);
        return false;
      }}
    />
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.card } });
