import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/components/screen";
import { color, radius, touch } from "@/components/theme";
import { Button, Empty, Notice, ProgressBar, T } from "@/components/ui";
import type { SyllabusChapter, SyllabusModule } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { placeFor } from "@/lib/links";
import { hrefFor } from "@/lib/open";
import { hasAudio } from "@/state/books";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

export default function CourseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, busy, reload } = useLoad(() => api.course(slug), slug);
  const [audio, setAudio] = useState(false);
  useEffect(() => {
    let here = true;
    void hasAudio(slug).then((found) => here && setAudio(found));
    return () => void (here = false);
  }, [slug]);

  if (!data) {
    return (
      <Screen>
        {error ? <Empty title="Could not open this course" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} /> : <Empty title="Opening the course" busy />}
      </Screen>
    );
  }
  if (data.access !== "active" || !data.syllabus) {
    // Said without a price or a way to buy, which the app stores do not allow here.
    return (
      <Screen>
        <Empty title={data.course.title} text="This course is not open on your account." mood="sleep" />
      </Screen>
    );
  }

  const { syllabus, enrollment } = data;
  const next = syllabus.continueHref ? placeFor(syllabus.continueHref, WEB_URL) : null;
  const percent = enrollment?.percentComplete ?? 0;
  return (
    <Screen onRefresh={reload} refreshing={busy}>
      <Stack.Screen options={{ title: data.course.title }} />
      <View style={styles.head}>
        <T tone="heading">{data.course.title}</T>
        <T tone="small">
          {enrollment?.chaptersCompleted ?? 0} of {syllabus.chapterCount} chapters
        </T>
        <ProgressBar percent={percent} label={`${Math.round(percent)}% done`} />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <View style={styles.actions}>
        {next?.kind === "lesson" ? <Button style={styles.grow} label={percent > 0 ? "Continue" : "Start"} onPress={() => router.push(hrefFor(next))} /> : null}
        {audio ? <Button style={styles.grow} kind="quiet" label="Listen" onPress={() => router.push({ pathname: "/course/[slug]/listen", params: { slug } })} /> : null}
      </View>
      {syllabus.modules.map((module) => (
        <ModuleList key={module.id} course={slug} module={module} />
      ))}
    </Screen>
  );
}

function ModuleList({ course, module }: { course: string; module: SyllabusModule }) {
  return (
    <View style={styles.module}>
      <T tone="title" role="heading">
        {module.title}
      </T>
      <View style={styles.box}>
        {module.chapters.map((chapter, index) => (
          <ChapterRow key={chapter.id} chapter={chapter} first={index === 0} onOpen={() => router.push(hrefFor({ kind: "lesson", course, chapter: chapter.slug }))} />
        ))}
      </View>
    </View>
  );
}

const MARKS = {
  COMPLETED: { name: "checkmark-circle", color: color.ok, words: "done" },
  IN_PROGRESS: { name: "ellipse-outline", color: color.cobalt, words: "in progress" },
  NOT_STARTED: { name: "ellipse-outline", color: color.muted, words: "not started" },
} as const;

function ChapterRow({ chapter, first, onOpen }: { chapter: SyllabusChapter; first: boolean; onOpen: () => void }) {
  const mark = MARKS[chapter.status];
  return (
    <Pressable
      role="link"
      disabled={chapter.locked}
      aria-disabled={chapter.locked}
      aria-label={`${chapter.title}, ${chapter.locked ? "locked" : mark.words}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.chapter, !first && styles.divided, pressed && { backgroundColor: color.cobaltSoft }]}
    >
      <Ionicons name={chapter.locked ? "lock-closed-outline" : mark.name} size={22} color={chapter.locked ? color.muted : mark.color} />
      <View style={styles.grow}>
        <T tone="label" style={chapter.locked ? { color: color.muted } : undefined}>
          {chapter.title}
        </T>
        {chapter.locked && chapter.unlocksAfter ? <T tone="small">Opens after {chapter.unlocksAfter}</T> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { gap: 10 },
  actions: { flexDirection: "row", gap: 12 },
  grow: { flex: 1 },
  module: { gap: 10 },
  box: { backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: radius, overflow: "hidden" },
  chapter: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: touch + 8, paddingHorizontal: 16, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
});
