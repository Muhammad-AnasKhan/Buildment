import { router } from "expo-router";
import { StyleSheet } from "react-native";
import { splitTitle } from "@/lib/courses";
import { size, type Download } from "@/lib/downloads";
import { useDownloads } from "@/state/downloads";
import { Cover } from "./cover";
import { Icon } from "./icon";
import { color } from "./theme";
import { Row, Rows, Section } from "./ui";

function words({ status, bytes, total }: Download): string {
  if (status === "saved") return size(total);
  if (status === "waiting") return "Waiting for another download";
  return `${status === "downloading" ? "Downloading" : "Not finished"}, ${size(bytes)} of ${size(total)}`;
}

/** The courses kept on this phone. Nothing here asks the server, so it works without internet. */
export function SavedCourses({ title, toAudio }: { title?: string; toAudio?: boolean }) {
  const items = Object.values(useDownloads().courses).filter((item) => !toAudio || item.recordings > 0);
  if (items.length === 0) return null;
  const rows = (
    <Rows>
      {items.map((item, index) => (
        <Row
          key={item.course}
          front={<Cover url={item.coverUrl} slug={item.course} ratio={4 / 3} style={styles.thumb} />}
          title={splitTitle(item.title).name}
          text={words(item)}
          last={index === items.length - 1}
          end={<Icon name="chevron-forward" size={18} color={color.muted} />}
          onPress={() => router.push({ pathname: toAudio ? "/course/[slug]/listen" : "/course/[slug]", params: { slug: item.course } })}
        />
      ))}
    </Rows>
  );
  return title ? <Section title={title}>{rows}</Section> : rows;
}

const styles = StyleSheet.create({ thumb: { width: 76 } });
