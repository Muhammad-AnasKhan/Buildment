import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/components/screen";
import { color, radius } from "@/components/theme";
import { Button, Empty, Notice, ProgressBar, T } from "@/components/ui";
import type { DashboardCourse } from "@/lib/api-types";
import { WEB_URL } from "@/lib/config";
import { continueCourse, nextPlace, openCourses, stateLabel } from "@/lib/courses";
import { hrefFor } from "@/lib/open";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

export default function LearnScreen() {
  const { data, error, busy, reload } = useLoad(api.dashboard, "dashboard");

  if (!data) {
    return (
      <Screen inTabs>
        {error ? (
          <Empty title="Could not load your courses" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
        ) : (
          <Empty title="Loading your courses" busy />
        )}
      </Screen>
    );
  }

  const next = continueCourse(data.courses);
  const courses = openCourses(data.courses);
  const firstName = data.learner.name.trim().split(/\s+/)[0];
  const days = data.habit.streakCount;

  return (
    <Screen inTabs onRefresh={reload} refreshing={busy}>
      <View style={styles.top}>
        <T tone="heading" style={styles.grow}>
          {firstName ? `Hi, ${firstName}` : "Hi"}
        </T>
        {days > 0 ? (
          <View style={styles.streak}>
            <T tone="label">{days === 1 ? "1 day streak" : `${days} day streak`}</T>
          </View>
        ) : null}
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {next ? <ContinueCard course={next} /> : null}

      {courses.length > 0 ? (
        <View style={styles.list}>
          <T tone="title" role="heading">
            My courses
          </T>
          {courses.map((course) => (
            <CourseRow key={course.id} course={course} />
          ))}
        </View>
      ) : (
        <Empty title="No courses yet" text="Courses you join with this account show up here." mood="wave" />
      )}
    </Screen>
  );
}

function ContinueCard({ course }: { course: DashboardCourse }) {
  const lesson = course.targetChapter?.title;
  return (
    <View style={styles.card}>
      <T tone="small">{course.title}</T>
      <T tone="title">{lesson ?? course.title}</T>
      <ProgressBar percent={course.percentComplete} label={`${course.title}: ${Math.round(course.percentComplete)}% done`} />
      <Button label={course.state === "NOT_STARTED" ? "Start" : "Continue"} onPress={() => router.push(hrefFor(nextPlace(course, WEB_URL)))} />
    </View>
  );
}

function CourseRow({ course }: { course: DashboardCourse }) {
  return (
    <Pressable
      role="link"
      aria-label={`${course.title}, ${stateLabel(course)}`}
      onPress={() => router.push(hrefFor({ kind: "course", course: course.slug }))}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.cobaltSoft }]}
    >
      <View style={styles.top}>
        <T tone="label" style={styles.grow}>
          {course.title}
        </T>
        <T tone="small">{stateLabel(course)}</T>
      </View>
      <ProgressBar percent={course.percentComplete} label={`${course.title} progress`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  streak: { backgroundColor: color.marker, borderRadius: radius, paddingHorizontal: 10, paddingVertical: 5 },
  card: { backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: radius, padding: 18, gap: 12 },
  list: { gap: 12 },
  row: { backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: radius, padding: 16, gap: 12 },
});
