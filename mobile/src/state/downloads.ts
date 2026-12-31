import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { createDownloads } from "@/lib/downloads";
import { forPhone } from "@/lib/lesson-text";
import { disk } from "./disk";
import { api } from "./session";

/** Courses kept on this phone. */
export const downloads = createDownloads({
  disk,
  async lessonText(course, chapter) {
    const { lesson } = await api.chapterDownload(course, chapter);
    return lesson.content ? forPhone(lesson.content.source) : null;
  },
});

AppState.addEventListener("change", (next) => {
  if (next === "active") downloads.wake();
});

export const useDownloads = () => useSyncExternalStore(downloads.subscribe, downloads.get, downloads.get);
