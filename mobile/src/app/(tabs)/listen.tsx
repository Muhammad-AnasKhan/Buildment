import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/components/cover";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { Button, Empty, Notice, T } from "@/components/ui";
import { openCourses } from "@/lib/courses";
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
    <Screen inTabs onRefresh={reload} refreshing={busy && data !== null}>
      <T tone="display">Listen</T>
      {error && data ? <Notice tone="error">{error}</Notice> : null}
      {!data ? (
        error ? (
          <>
            <Empty title="Could not load your audio" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
            <SavedCourses title="On this phone" toAudio />
          </>
        ) : (
          <Empty title="Looking for audio" busy />
        )
      ) : data.length === 0 ? (
        <Empty title="Nothing to listen to yet" text="Courses with a recording show up here." mood="sleep" />
      ) : (
        <View style={styles.list}>
          {data.map((course) => (
            <Pressable
              key={course.id}
              role="link"
              onPress={() => router.push({ pathname: "/course/[slug]/listen", params: { slug: course.slug } })}
              style={({ pressed }) => [styles.book, pressed && { opacity: 0.7 }]}
            >
              <Cover url={course.coverUrl} slug={course.slug} ratio={1} />
              <T tone="label">{course.title}</T>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 },
  book: { width: "47.5%", gap: 8 },
});
