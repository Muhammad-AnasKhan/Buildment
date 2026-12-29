import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { CarryOnListening } from "@/components/carry-on";
import { Cover } from "@/components/cover";
import { CourseGhost } from "@/components/ghosts";
import { Icon } from "@/components/icon";
import { Press } from "@/components/motion";
import { Quote } from "@/components/quote";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { color, gutter } from "@/components/theme";
import { Today } from "@/components/today";
import { Button, Empty, Link, ProgressBar, Row, Rows, Section, Stale, T } from "@/components/ui";
import { Week } from "@/components/week";
import { Wordmark } from "@/components/wordmark";
import type { DashboardCourse } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { continueCourse, nextPlace, openCourses, splitTitle, stateLabel } from "@/lib/courses";
import { hrefFor } from "@/lib/open";
import { dayOf } from "@/lib/progress";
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

const openNext = (course: DashboardCourse) => router.push(hrefFor(nextPlace(course, WEB_URL)));

export default function LearnScreen() {
  const { data, error, busy, fresh, reload } = useLoad(today, "today");

  if (!data) {
    return (
      <Screen inTabs>
        {error ? (
          <>
            <SavedCourses title="On this phone" />
            <Empty title="Could not load your courses" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
          </>
        ) : (
          <>
            <Top level={null} />
            <CourseGhost label="Loading your courses" />
          </>
        )}
      </Screen>
    );
  }

  const next = continueCourse(data.courses);
  const courses = openCourses(data.courses);
  const others = courses.filter((course) => course.id !== next?.id);
  const { gamification, highlight } = data;
  const { week } = data.activity;
  // What the phone saw on an earlier day says nothing about today.
  const current = fresh || week.at(-1)?.day === dayOf(new Date());

  return (
    <Screen inTabs onRefresh={reload}>
      <Top level={gamification.hidden ? null : (gamification.level?.level ?? null)} />
      <Stale error={error} onRetry={reload} />

      {next ? <Current course={next} /> : null}
      {courses.length === 0 ? <Empty title="No courses yet" text="Courses you join with this account show up here." mood="wave" /> : null}
      <CarryOnListening />

      {current && data.games.length > 0 ? <Today week={week} games={data.games} onStudy={next ? () => openNext(next) : null} /> : null}
      {current ? <Week days={week} streak={data.habit.streakCount} seconds={data.overview.weekSeconds} /> : null}

      {others.length > 0 ? (
        <Section title={next ? "Your other courses" : "Your courses"}>
          <Rows>
            {others.map((course, index) => (
              <Row
                key={course.id}
                front={<Cover url={course.coverUrl} slug={course.slug} ratio={4 / 3} style={styles.thumb} />}
                title={splitTitle(course.title).name}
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
          <Press role="link" onPress={() => router.push(hrefFor({ kind: "lesson", course: highlight.courseSlug, chapter: highlight.chapterSlug }))} style={styles.marked}>
            <Quote highlight={highlight} lines={4} />
            <T tone="small">{highlight.chapterTitle}</T>
          </Press>
        </Section>
      ) : null}
    </Screen>
  );
}

function Top({ level }: { level: number | null }) {
  return (
    <View style={styles.top}>
      <Wordmark height={24} />
      {level === null ? null : <Link role="link" label={`Level ${level}`} onPress={() => router.push("/ranks")} />}
    </View>
  );
}

/** The course to carry on with. Its picture runs to the edges of the phone. */
function Current({ course }: { course: DashboardCourse }) {
  const started = course.state !== "NOT_STARTED";
  const { name } = splitTitle(course.title);
  return (
    <View style={styles.current}>
      <Pressable role="link" aria-label={`Open ${course.title}`} onPress={() => router.push(hrefFor({ kind: "course", course: course.slug }))} style={({ pressed }) => [styles.opens, pressed && { opacity: 0.85 }]}>
        <Cover url={course.coverUrl} slug={course.slug} wide style={styles.bleed} />
        <View style={styles.name}>
          <T tone="label" style={styles.grow}>
            {name}
          </T>
          <Icon name="chevron-forward" size={18} color={color.muted} />
        </View>
      </Pressable>
      <T tone="display" numberOfLines={3}>
        {course.targetChapter?.title ?? name}
      </T>
      {started ? (
        <View style={styles.progress}>
          <View style={styles.grow}>
            <ProgressBar percent={course.percentComplete} label={`${course.title}: ${Math.round(course.percentComplete)}% done`} />
          </View>
          <T tone="small">{stateLabel(course)}</T>
        </View>
      ) : null}
      <Button label={started ? "Continue" : "Start"} onPress={() => openNext(course)} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: -12 },
  grow: { flex: 1 },
  current: { gap: 14 },
  opens: { gap: 14 },
  bleed: { marginHorizontal: -gutter },
  name: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: -8 },
  progress: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 76 },
  marked: { gap: 8 },
});
