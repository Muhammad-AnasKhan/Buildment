import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icon";
import { PuzzleTiles } from "@/components/puzzle-tiles";
import { Quote } from "@/components/quote";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { color, gutter } from "@/components/theme";
import { Button, Empty, Notice, ProgressBar, Row, Rows, Section, T } from "@/components/ui";
import { Week } from "@/components/week";
import { Wordmark } from "@/components/wordmark";
import type { DashboardCourse } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { continueCourse, nextPlace, openCourses, stateLabel } from "@/lib/courses";
import { hrefFor } from "@/lib/open";
import { checkSaved } from "@/state/books";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

/** The courses must load. The rest is extra, so a problem there only leaves its part out. */
async function today() {
  const [dashboard, games, highlights] = await Promise.all([
    api.dashboard(),
    api.games().then(({ games }) => games, () => []),
    api.highlights().catch(() => []),
  ]);
  checkSaved(dashboard.courses);
  return { ...dashboard, games, highlight: highlights[0] ?? null };
}

export default function LearnScreen() {
  const { data, error, busy, reload } = useLoad(today, "today");

  if (!data) {
    return (
      <Screen inTabs>
        {error ? (
          <>
            <Empty title="Could not load your courses" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
            <SavedCourses title="On this phone" />
          </>
        ) : (
          <Empty title="Loading your courses" busy />
        )}
      </Screen>
    );
  }

  const next = continueCourse(data.courses);
  const courses = openCourses(data.courses);
  const others = courses.filter((course) => course.id !== next?.id);
  const { gamification, highlight } = data;
  const level = gamification.hidden ? null : gamification.level;

  return (
    <Screen inTabs onRefresh={reload} refreshing={busy}>
      <View style={styles.top}>
        <Wordmark height={24} />
        {level ? (
          <Pressable role="link" onPress={() => router.push("/ranks")} hitSlop={12}>
            <T tone="label" style={{ color: color.cobalt }}>
              Level {level.level}
            </T>
          </Pressable>
        ) : null}
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {next ? <Current course={next} /> : null}
      {courses.length === 0 ? <Empty title="No courses yet" text="Courses you join with this account show up here." mood="wave" /> : null}

      <Week days={data.activity.week} streak={data.habit.streakCount} seconds={data.overview.weekSeconds} />

      {data.games.length > 0 ? (
        <Section title="Today's puzzles">
          <PuzzleTiles games={data.games} />
        </Section>
      ) : null}

      {others.length > 0 ? (
        <Section title={next ? "Your other courses" : "Your courses"}>
          <Rows>
            {others.map((course, index) => (
              <Row
                key={course.id}
                front={<Cover url={course.coverUrl} slug={course.slug} ratio={4 / 3} style={styles.thumb} />}
                title={course.title}
                text={stateLabel(course)}
                last={index === others.length - 1}
                end={<Icon name="chevron-forward" size={18} color={color.muted} />}
                onPress={() => router.push(hrefFor({ kind: "course", course: course.slug }))}
              />
            ))}
          </Rows>
        </Section>
      ) : null}

      {highlight ? (
        <Section title="You marked this" link="All highlights" onLink={() => router.push("/highlights")}>
          <Pressable role="link" onPress={() => router.push(hrefFor({ kind: "lesson", course: highlight.courseSlug, chapter: highlight.chapterSlug }))} style={styles.marked}>
            <Quote highlight={highlight} lines={4} />
            <T tone="small">{highlight.chapterTitle}</T>
          </Pressable>
        </Section>
      ) : null}
    </Screen>
  );
}

/** The course to carry on with. Its picture runs to the edges of the phone. */
function Current({ course }: { course: DashboardCourse }) {
  const started = course.state !== "NOT_STARTED";
  return (
    <View style={styles.current}>
      <Pressable role="link" aria-label={`Open ${course.title}`} onPress={() => router.push(hrefFor({ kind: "course", course: course.slug }))} style={styles.bleed}>
        <Cover url={course.coverUrl} slug={course.slug} />
      </Pressable>
      <View style={styles.words}>
        <T tone="small">{course.title}</T>
        <T tone="display">{course.targetChapter?.title ?? course.title}</T>
      </View>
      {started ? (
        <View style={styles.progress}>
          <View style={styles.grow}>
            <ProgressBar percent={course.percentComplete} label={`${course.title}: ${Math.round(course.percentComplete)}% done`} />
          </View>
          <T tone="small">{stateLabel(course)}</T>
        </View>
      ) : null}
      <Button label={started ? "Continue" : "Start"} onPress={() => router.push(hrefFor(nextPlace(course, WEB_URL)))} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: -12 },
  grow: { flex: 1 },
  current: { gap: 16 },
  bleed: { marginHorizontal: -gutter },
  words: { gap: 4 },
  progress: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 76 },
  marked: { gap: 8 },
});
