import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/components/screen";
import { color, radius } from "@/components/theme";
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
      <T tone="heading">Listen</T>
      {error && data ? <Notice tone="error">{error}</Notice> : null}
      {!data ? (
        error ? (
          <Empty title="Could not load your audio" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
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
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.cobaltSoft }]}
            >
              <Ionicons name="headset" size={24} color={color.cobalt} />
              <T tone="label" style={styles.grow}>
                {course.title}
              </T>
              <Ionicons name="chevron-forward" size={20} color={color.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, padding: 16, backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: radius },
  grow: { flex: 1 },
});
