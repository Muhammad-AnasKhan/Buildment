import { StyleSheet } from "react-native";
import { splitTitle } from "@/lib/courses";
import { Cover } from "./cover";
import { Icon } from "./icon";
import { color } from "./theme";
import { Row } from "./ui";

const THUMB = 76;

/** A course as a row: its picture, its short name and a few words about it. */
export function CourseRow({ title, coverUrl, slug, text, last, onPress }: { title: string; coverUrl: string | null; slug: string; text: string; last: boolean; onPress: () => void }) {
  return (
    <Row
      front={<Cover url={coverUrl} slug={slug} ratio={4 / 3} style={styles.thumb} />}
      frontWidth={THUMB}
      title={splitTitle(title).name}
      text={text}
      last={last}
      end={<Icon name="chevron-forward" size={18} color={color.muted} />}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({ thumb: { width: THUMB } });
