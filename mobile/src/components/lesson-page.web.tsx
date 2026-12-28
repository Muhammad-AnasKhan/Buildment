import type { LessonPageProps } from "./lesson-page";

// The browser copy of the app, for development only: a plain frame. A browser does not let one site look
// inside another, so the link rules and hidden parts of lesson-page.tsx work on a phone only.
export function LessonPage({ url, title }: LessonPageProps) {
  return <iframe src={url} title={title} style={{ flex: 1, border: 0, width: "100%", height: "100%" }} />;
}
