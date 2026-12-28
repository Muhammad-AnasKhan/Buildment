import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Cover } from "@/components/cover";
import { DownloadBox } from "@/components/download-box";
import { CourseGhost } from "@/components/ghosts";
import { Icon } from "@/components/icon";
import { Route } from "@/components/route";
import { Screen } from "@/components/screen";
import { color, gutter } from "@/components/theme";
import { Button, Empty, Notice, ProgressBar, Row, Stale, T } from "@/components/ui";
import { WEB_URL } from "@/lib/config";
import { splitTitle } from "@/lib/courses";
import { placeFor } from "@/lib/links";
import { hrefFor } from "@/lib/open";
import { courseFor, hasAudio } from "@/state/books";
import { feel } from "@/state/feel";
import { useLoad } from "@/state/use-load";

export default function CourseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: loaded, error, busy, fresh, reload } = useLoad(() => courseFor(slug), `course.${slug}`);
  const data = loaded?.data;
  const offline = error !== null || (fresh && loaded?.offline === true);
  const [audio, setAudio] = useState(false);
  useEffect(() => {
    let here = true;
    void hasAudio(slug).then((found) => here && setAudio(found));
    return () => void (here = false);
  }, [slug]);

  // Coming back from a lesson that is now done: the phone says so too, and Dot moves on with a jump.
  const done = data?.enrollment?.chaptersCompleted ?? null;
  const before = useRef<number | null>(null);
  useEffect(() => {
    if (done === null) return;
    if (before.current !== null && done > before.current) feel.done();
    before.current = done;
  }, [done]);

  if (!data) {
    return <Screen>{error ? <Empty title="Could not open this course" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} /> : <CourseGhost label="Opening the course" />}</Screen>;
  }
  const { name, rest } = splitTitle(data.course.title);
  if (data.access !== "active" || !data.syllabus) {
    // Said without a price or a way to buy, which the app stores do not allow here.
    return (
      <Screen>
        <Empty title={name} text="This course is not open on your account." mood="sleep" />
      </Screen>
    );
  }

  const { syllabus, enrollment } = data;
  const next = syllabus.continueHref ? placeFor(syllabus.continueHref, WEB_URL) : null;
  const here = next?.kind === "lesson" ? next.chapter : null;
  const title = syllabus.modules.flatMap((module) => module.chapters).find((chapter) => chapter.slug === here)?.title;
  const percent = enrollment?.percentComplete ?? 0;
  const verb = percent > 0 ? "Continue" : "Start";
  return (
    <Screen onRefresh={reload} foot={next?.kind === "lesson" ? <Button lines={1} label={title ? `${verb}: ${title}` : verb} onPress={() => router.push(hrefFor(next))} /> : undefined}>
      <Stack.Screen options={{ title: "" }} />
      <View style={styles.head}>
        <Cover url={data.course.coverUrl} slug={slug} wide style={styles.cover} />
        <View style={styles.words}>
          <T tone="display">{name}</T>
          {rest ? <T style={{ color: color.muted }}>{rest}</T> : null}
        </View>
        <View style={styles.progress}>
          <View style={styles.grow}>
            <ProgressBar percent={percent} label={`${Math.round(percent)}% done`} />
          </View>
          <T tone="small">
            {enrollment?.chaptersCompleted ?? 0} of {syllabus.chapterCount} chapters
          </T>
        </View>
      </View>
      {loaded.offline && offline ? <Notice>No connection to Edorax. This is the copy on your phone.</Notice> : <Stale error={error} onRetry={reload} />}
      <DownloadBox
        overview={data}
        offline={offline}
        above={
          audio ? (
            <Row
              front={<Icon name="headset" size={22} color={color.cobalt} />}
              title="Listen to it"
              text="Every recorded chapter, one after another"
              end={<Icon name="chevron-forward" size={18} color={color.muted} />}
              last
              onPress={() => router.push({ pathname: "/course/[slug]/listen", params: { slug } })}
            />
          ) : null
        }
      />
      <Route course={slug} modules={syllabus.modules} here={here} cheer={done ?? 0} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 14 },
  cover: { marginHorizontal: -gutter, marginTop: -gutter },
  words: { gap: 4 },
  progress: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
});
