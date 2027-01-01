import { router } from "expo-router";
import { size, type Download } from "@/lib/downloads";
import { useDownloads } from "@/state/downloads";
import { CourseRow } from "./course-row";
import { Rows, Section } from "./ui";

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
        <CourseRow
          key={item.course}
          title={item.title}
          coverUrl={item.coverUrl}
          slug={item.course}
          text={words(item)}
          last={index === items.length - 1}
          onPress={() => router.push({ pathname: toAudio ? "/course/[slug]/listen" : "/course/[slug]", params: { slug: item.course } })}
        />
      ))}
    </Rows>
  );
  return title ? <Section title={title}>{rows}</Section> : rows;
}
