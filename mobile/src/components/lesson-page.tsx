import { useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { WEB_URL } from "@/lib/config";
import { decideLink, type LinkDecision } from "@/lib/links";
import { fromReader, READER_SCRIPT, readReaderMessage } from "@/lib/reader-script";
import { color } from "./theme";

export type LessonPageProps = {
  url: string;
  title: string;
  onLeave: (decision: Exclude<LinkDecision, { action: "stay" }>) => void;
  /** The lesson page moved to this address. */
  onPage: (href: string) => void;
  onSound: () => void;
  onFailed: () => void;
};

/** The Edorax lesson reader, held to lessons. Everything else goes through `onLeave`. */
export function LessonPage({ url, title, onLeave, onPage, onSound, onFailed }: LessonPageProps) {
  // `object` because the package types its own default as "no props at all".
  const view = useRef<WebView<object>>(null);

  function onMessage(raw: string, from: string) {
    if (!fromReader(from, WEB_URL)) return;
    const message = readReaderMessage(raw);
    if (!message) return;
    if (message.type === "sound") return onSound();
    const decision = decideLink(message.href, WEB_URL);
    if (decision.action === "stay") {
      if (message.type === "page") return onPage(message.href);
      return view.current?.injectJavaScript(`location.href = ${JSON.stringify(message.href)}; true;`);
    }
    // The page already moved there by itself, so take it back as well.
    if (message.type === "page") view.current?.goBack();
    onLeave(decision);
  }

  return (
    <WebView<object>
      ref={view}
      source={{ uri: url }}
      style={styles.page}
      accessibilityLabel={title}
      injectedJavaScriptBeforeContentLoaded={READER_SCRIPT}
      injectedJavaScript={READER_SCRIPT}
      onMessage={(event) => onMessage(event.nativeEvent.data, event.nativeEvent.url)}
      onShouldStartLoadWithRequest={(request) => {
        // Players inside a lesson load their own frames.
        if (request.isTopFrame === false) return true;
        const decision = decideLink(request.url, WEB_URL);
        if (decision.action === "stay") return true;
        onLeave(decision);
        return false;
      }}
      originWhitelist={["*"]}
      setSupportMultipleWindows={false}
      sharedCookiesEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      allowFileAccess={false}
      startInLoadingState
      onError={onFailed}
      onHttpError={(event) => {
        if (event.nativeEvent.statusCode >= 500) onFailed();
      }}
      onContentProcessDidTerminate={() => view.current?.reload()}
      onRenderProcessGone={onFailed}
    />
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.paper } });
