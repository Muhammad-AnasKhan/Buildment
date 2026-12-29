import { View } from "react-native";
import type { SavedLessonProps } from "./saved-lesson";

// The browser copy of the app, for development only. The empty sandbox keeps scripts and links off, as on a phone.
export function SavedLesson({ title, html }: SavedLessonProps) {
  return (
    <View style={{ flex: 1 }}>
      <iframe sandbox="" srcDoc={html} title={title} style={{ position: "absolute", inset: 0, border: 0, width: "100%", height: "100%" }} />
    </View>
  );
}
