import { useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import { WEB_URL } from "@/lib/config";
import { decideLink, HANDOFF_PATH, type Frame, type LinkDecision } from "@/lib/links";
import type { PageProblem } from "@/lib/page-problem";
import { fromReader, pageScript, readReaderMessage } from "@/lib/reader-script";
import { PageSkeleton } from "./page-skeleton";
import { color } from "./theme";

export type LessonPageProps = {
  url: string;
  title: string;
  frame?: Frame;
  onLeave: (decision: Exclude<LinkDecision, { action: "stay" }>) => void;
  /** The lesson page moved to this address. */
  onPage: (href: string) => void;
  onSound: () => void;
  onFailed: (why: PageProblem) => void;
  /** Whose account the page is signed in to; null for nobody. Activity pages only. */
  onAccount?: (id: string | null) => void;
  /** The website does not sign the app in to this kind of page yet. */
  onHandoffRefused?: () => void;
};

/** A page of the website, held to its own kind: lessons, or puzzles and calls. Everything else goes through `onLeave`. */
export function LessonPage({ url, title, frame = "lesson", onLeave, onPage, onSound, onFailed, onAccount, onHandoffRefused }: LessonPageProps) {
  // `object` because the package types its own default as "no props at all".
  const view = useRef<WebView<object>>(null);
  const script = pageScript(frame);

  function onMessage(raw: string, from: string) {
    if (!fromReader(from, WEB_URL)) return;
    const message = readReaderMessage(raw);
    if (!message) return;
    if (message.type === "sound") return onSound();
    if (message.type === "account") return onAccount?.(message.id);
    const decision = decideLink(message.href, WEB_URL, frame);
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
      injectedJavaScriptBeforeContentLoaded={script}
      injectedJavaScript={script}
      onMessage={(event) => onMessage(event.nativeEvent.data, event.nativeEvent.url)}
      onShouldStartLoadWithRequest={(request) => {
        // Players inside a lesson load their own frames.
        if (request.isTopFrame === false) return true;
        const decision = decideLink(request.url, WEB_URL, frame);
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
      // A call speaks by itself, and listens once the learner allows the microphone.
      mediaPlaybackRequiresUserAction={frame === "lesson"}
      mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
      startInLoadingState
      renderLoading={() => <PageSkeleton frame={frame} />}
      onError={() => onFailed("connection")}
      onHttpError={(event) => {
        const { statusCode, url: from } = event.nativeEvent;
        if (statusCode === 400 && from.includes(HANDOFF_PATH)) onHandoffRefused?.();
        else if (statusCode >= 500) onFailed("server");
        else if (statusCode === 404 || statusCode === 410) onFailed("missing");
      }}
      onContentProcessDidTerminate={() => view.current?.reload()}
      onRenderProcessGone={() => onFailed("server")}
    />
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.paper } });
