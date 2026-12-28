import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { ListGhost } from "@/components/ghosts";
import { Quote } from "@/components/quote";
import { Screen } from "@/components/screen";
import { color, gutter } from "@/components/theme";
import { Button, Empty, Rows, Section, Stale, T } from "@/components/ui";
import type { Highlight } from "@/lib/api-types";
import { splitTitle } from "@/lib/courses";
import { hrefFor } from "@/lib/open";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

function byCourse(highlights: readonly Highlight[]): Map<string, Highlight[]> {
  const courses = new Map<string, Highlight[]>();
  for (const item of highlights) courses.set(item.courseTitle, [...(courses.get(item.courseTitle) ?? []), item]);
  return courses;
}

export default function HighlightsScreen() {
  const { data, error, busy, reload } = useLoad(api.highlights, "highlights");
  if (!data) {
    return <Screen>{error ? <Empty title="Could not load your highlights" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} /> : <ListGhost label="Loading your highlights" />}</Screen>;
  }
  return (
    <Screen onRefresh={reload}>
      <Stale error={error} onRetry={reload} />
      {data.length === 0 ? <Empty title="Nothing marked yet" text="Press and hold on a sentence in a lesson, then pick a colour. It is kept here with your notes." mood="wave" /> : null}
      {[...byCourse(data)].map(([course, items]) => (
        <Section key={course} title={splitTitle(course).name}>
          <Rows>
            {items.map((item, index) => (
              <Pressable
                key={item.id}
                role="link"
                onPress={() => router.push(hrefFor({ kind: "lesson", course: item.courseSlug, chapter: item.chapterSlug }))}
                style={({ pressed }) => [styles.item, index > 0 && styles.divided, pressed && { backgroundColor: color.cobaltSoft }]}
              >
                <Quote highlight={item} />
                {item.note ? <T>{item.note}</T> : null}
                <T tone="small">{item.chapterTitle}</T>
              </Pressable>
            ))}
          </Rows>
        </Section>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { gap: 8, paddingHorizontal: gutter, paddingVertical: 16 },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
});
