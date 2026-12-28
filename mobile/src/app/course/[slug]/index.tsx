import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/components/cover";
import { DownloadBox } from "@/components/download-box";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { color, font, gutter, touch } from "@/components/theme";
import { Button, Empty, Notice, ProgressBar, Rows, T } from "@/components/ui";
import type { SyllabusChapter, SyllabusModule } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { placeFor } from "@/lib/links";
import { hrefFor } from "@/lib/open";
import { courseFor, hasAudio } from "@/state/books";
import { useLoad } from "@/state/use-load";

export default function CourseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: loaded, error, busy, reload } = useLoad(() => courseFor(slug), slug);
  const data = loaded?.data;
  const offline = loaded?.offline ?? false;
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
      <Stack.Screen options={{ title: "" }} />
      <View style={styles.head}>
        <Cover url={data.course.coverUrl} slug={slug} style={styles.cover} />
        <T tone="display">{data.course.title}</T>
        <View style={styles.progress}>
          <View style={styles.grow}>
            <ProgressBar percent={percent} label={`${Math.round(percent)}% done`} />
          </View>
          <T tone="small">
            {enrollment?.chaptersCompleted ?? 0} of {syllabus.chapterCount} chapters
          </T>
        </View>
        <View style={styles.actions}>
          {next?.kind === "lesson" ? <Button style={styles.grow} label={percent > 0 ? "Continue" : "Start"} onPress={() => router.push(hrefFor(next))} /> : null}
          {audio ? <Button style={styles.grow} kind="quiet" label="Listen" onPress={() => router.push({ pathname: "/course/[slug]/listen", params: { slug } })} /> : null}
        </View>
      </View>
      {error ? <Notice tone="error">{error}</Notice> : offline ? <Notice>No connection to Edorax. This is the copy on your phone.</Notice> : null}
      <DownloadBox overview={data} offline={offline || error !== null} />
      <Rows>
        {syllabus.modules.map((module, index) => (
          <ModuleList key={module.id} course={slug} module={module} first={index === 0} here={next?.kind === "lesson" ? next.chapter : null} />
        ))}
      </Rows>
    </Screen>
  );
}

/** One module, folded unless the learner is in it. */
function ModuleList({ course, module, first, here }: { course: string; module: SyllabusModule; first: boolean; here: string | null }) {
  const current = module.chapters.some((chapter) => chapter.slug === here);
  const [choice, setChoice] = useState<boolean | null>(null);
  const shown = choice ?? current;
  const total = module.chapters.length;
  const done = total > 0 && module.completedCount >= total;
  return (
    <View style={!first && styles.divided}>
      <Pressable role="button" aria-expanded={shown} aria-label={`${module.title}, ${module.completedCount} of ${total} done`} onPress={() => setChoice(!shown)} style={({ pressed }) => [styles.module, pressed && { backgroundColor: color.cobaltSoft }]}>
        <View style={styles.grow}>
          <T tone="title">{module.title}</T>
          <T tone="small" style={done ? { color: color.ok } : undefined}>
            {done ? "Finished" : `${module.completedCount} of ${total} done`}
          </T>
        </View>
        <Icon name={shown ? "chevron-up" : "chevron-down"} size={20} color={color.muted} />
      </Pressable>
      {shown
        ? module.chapters.map((chapter) => (
          <ChapterRow key={chapter.id} chapter={chapter} here={chapter.slug === here} onOpen={() => router.push(hrefFor({ kind: "lesson", course, chapter: chapter.slug }))} />
          ))
        : null}
    </View>
  );
}

const MARKS = {
  COMPLETED: { name: "checkmark-circle", color: color.ok, words: "done" },
  IN_PROGRESS: { name: "ellipse-outline", color: color.cobalt, words: "in progress" },
  NOT_STARTED: { name: "ellipse-outline", color: color.muted, words: "not started" },
} as const;

function ChapterRow({ chapter, here, onOpen }: { chapter: SyllabusChapter; here: boolean; onOpen: () => void }) {
  const mark = MARKS[chapter.status];
  return (
    <Pressable
      role="link"
      disabled={chapter.locked}
      aria-disabled={chapter.locked}
      aria-label={`${chapter.title}, ${chapter.locked ? "locked" : mark.words}${here ? ", you are here" : ""}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.chapter, here && styles.here, pressed && { backgroundColor: color.cobaltSoft }]}
    >
      <Icon name={chapter.locked ? "lock-closed-outline" : mark.name} size={22} color={chapter.locked ? color.muted : mark.color} />
      <View style={styles.grow}>
        <T tone="label" style={[chapter.locked && { color: color.muted }, here && { fontFamily: font.bold }]}>
          {chapter.title}
        </T>
        {chapter.locked && chapter.unlocksAfter ? <T tone="small">Opens after {chapter.unlocksAfter}</T> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { gap: 16 },
  cover: { marginHorizontal: -gutter, marginTop: -gutter },
  progress: { flexDirection: "row", alignItems: "center", gap: 12 },
  actions: { flexDirection: "row", gap: 12 },
  grow: { flex: 1 },
  module: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingHorizontal: gutter, paddingVertical: 12 },
  chapter: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: touch, paddingHorizontal: gutter, paddingVertical: 10 },
  here: { backgroundColor: color.cobaltSoft },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
});
