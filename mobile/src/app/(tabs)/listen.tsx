import { router } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { CarryOnListening } from "@/components/carry-on";
import { CourseRow } from "@/components/course-row";
import { Cover } from "@/components/cover";
import { GridGhost } from "@/components/ghosts";
import { Press } from "@/components/motion";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { gutter, pageWidth } from "@/components/theme";
import { Button, Empty, Rows, Stale, T } from "@/components/ui";
import { openCourses, splitTitle, stateLabel } from "@/lib/courses";
import { LARGE } from "@/lib/large-text";
import { hasAudio } from "@/state/books";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

async function coursesWithAudio() {
  const courses = openCourses((await api.dashboard()).courses);
  const audio = await Promise.all(courses.map((course) => hasAudio(course.slug)));
  return courses.filter((_, index) => audio[index]);
}

export default function ListenScreen() {
  const { data, error, busy, reload } = useLoad(coursesWithAudio, "listen");
  const { width, fontScale } = useWindowDimensions();
  const open = (slug: string) => router.push({ pathname: "/course/[slug]/listen", params: { slug } });

  return (
    <Screen inTabs onRefresh={reload}>
      <T tone="display">Listen</T>
      {data ? <Stale error={error} onRetry={reload} /> : null}
      <CarryOnListening />
      {data && error ? <SavedCourses title="On this phone" toAudio /> : null}
      {!data ? (
        error ? (
          <>
            <SavedCourses title="On this phone" toAudio />
            <Empty title="Could not load your audio" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
          </>
        ) : (
          <GridGhost label="Looking for audio" />
        )
      ) : data.length === 0 ? (
        <Empty title="Nothing to listen to yet" text="Courses with a recording show up here." mood="sleep" />
      ) : fontScale >= LARGE ? (
        <Rows>
          {data.map((course, index) => (
            <CourseRow key={course.id} title={course.title} coverUrl={course.coverUrl} slug={course.slug} text={stateLabel(course)} last={index === data.length - 1} onPress={() => open(course.slug)} />
          ))}
        </Rows>
      ) : (
        <View style={styles.list}>
          {data.map((course) => (
            <Press
              key={course.id}
              role="link"
              onPress={() => open(course.slug)}
              outer={styles.book}
              style={styles.gap}
            >
              <Cover url={course.coverUrl} slug={course.slug} ratio={1} />
              <View>
                <T tone="label" beside={Math.min(width - 2 * gutter, pageWidth) * (1 - BOOK)} numberOfLines={2}>
                  {splitTitle(course.title).name}
                </T>
                <T tone="small">{stateLabel(course)}</T>
              </View>
            </Press>
          ))}
        </View>
      )}
    </Screen>
  );
}

/** How much of the page one of two courses side by side takes. */
const BOOK = 0.475;

const styles = StyleSheet.create({
  list: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 },
  book: { width: `${BOOK * 100}%` },
  gap: { gap: 8 },
});
