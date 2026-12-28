import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { CarryOnListening } from "@/components/carry-on";
import { Cover } from "@/components/cover";
import { GridGhost } from "@/components/ghosts";
import { Press } from "@/components/motion";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { Button, Empty, Stale, T } from "@/components/ui";
import { openCourses, splitTitle, stateLabel } from "@/lib/courses";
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
      ) : (
        <View style={styles.list}>
          {data.map((course) => (
            <Press
              key={course.id}
              role="link"
              onPress={() => router.push({ pathname: "/course/[slug]/listen", params: { slug: course.slug } })}
              outer={styles.book}
              style={styles.gap}
            >
              <Cover url={course.coverUrl} slug={course.slug} ratio={1} />
              <View>
                <T tone="label" numberOfLines={2}>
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

const styles = StyleSheet.create({
  list: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 },
  book: { width: "47.5%" },
  gap: { gap: 8 },
});
