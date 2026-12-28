import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CourseOverview } from "@/lib/api-types";
import { planFor, size, type Plan } from "@/lib/downloads";
import { bookFor } from "@/state/books";
import { downloads, useDownloads } from "@/state/downloads";
import { player } from "@/state/player";
import { Icon } from "./icon";
import { color } from "./theme";
import { Button, Notice, ProgressBar, T } from "./ui";

const lessons = (count: number) => (count === 1 ? "1 lesson" : `${count} lessons`);

/** Everything about keeping one course on the phone: its size, its progress, stopping and deleting it. */
export function DownloadBox({ overview, offline }: { overview: CourseOverview; offline: boolean }) {
  const { slug } = overview.course;
  const { ready, courses } = useDownloads();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    let here = true;
    if (!offline) void bookFor(overview).then((book) => here && setPlan(planFor(overview, book.tracks)), () => undefined);
    return () => void (here = false);
  }, [overview, offline]);

  const item = courses[slug];
  if (!ready || (!item && !plan)) return null;
  if (!item) {
    return (
      <View style={styles.box}>
        <Button kind="quiet" label={`Download, about ${size(plan!.bytes)}`} onPress={() => void downloads.start(plan!)} />
        <T tone="small">
          {plan!.tracks.length > 0 ? "Saves the audio, then the lesson text." : "Saves the lesson text."} Videos, quizzes, puzzles and tutor calls still need the internet.
        </T>
      </View>
    );
  }

  const { status, bytes, total } = item;
  const amount = `${size(bytes)} of ${size(total)}`;
  if (deleting) {
    return (
      <View style={styles.box}>
        <T tone="label">Delete this download from your phone?</T>
        <T tone="small">Your progress in the course stays.</T>
        <View style={styles.row}>
          <Button
            style={styles.grow}
            kind="danger"
            label="Delete"
            onPress={() => {
              setDeleting(false);
              // Its files are about to go, so what plays from them stops first.
              if (player.get().book?.course === slug) player.close();
              void downloads.remove(slug);
            }}
          />
          <Button style={styles.grow} kind="quiet" label="Keep" onPress={() => setDeleting(false)} />
        </View>
      </View>
    );
  }
  if (status === "waiting" || status === "downloading") {
    return (
      <View style={styles.box}>
        <T tone="label">{status === "waiting" ? "Waiting for another download" : `Downloading, ${amount}`}</T>
        <ProgressBar percent={(bytes / total) * 100} label={`Download: ${amount}`} />
        <T tone="small">Keep the app open until it is done.</T>
        <Button kind="quiet" label="Stop" onPress={() => void downloads.stop(slug)} />
      </View>
    );
  }
  if (status === "stopped" || status === "failed") {
    return (
      <View style={styles.box}>
        <T tone="label">Download not finished, {amount}</T>
        <ProgressBar percent={(bytes / total) * 100} label={`Download: ${amount}`} />
        {item.problem ? <Notice tone="error">{item.problem}</Notice> : <T tone="small">What has arrived is kept.</T>}
        <View style={styles.row}>
          <Button style={styles.grow} label="Carry on" onPress={() => downloads.resume(slug)} />
          <Button style={styles.grow} kind="quiet" label="Delete" onPress={() => setDeleting(true)} />
        </View>
      </View>
    );
  }
  const fresh = plan ? downloads.newIn(plan) : 0;
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Icon name="checkmark-circle" size={22} color={color.ok} />
        <T tone="label" style={styles.grow}>
          On this phone, {size(total)}
        </T>
        <Pressable role="button" aria-label="Delete this download" hitSlop={14} onPress={() => setDeleting(true)} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <T tone="label" style={{ color: color.cobalt }}>
            Delete
          </T>
        </Pressable>
      </View>
      {fresh > 0 ? <T tone="small">{lessons(fresh)} opened or changed since you downloaded it.</T> : null}
      {fresh === 0 && item.without > 0 ? (
        <T tone="small">The text of {lessons(item.without)} is not here yet. Open the next lesson online, give the course a score if it asks, then get the rest.</T>
      ) : null}
      <T tone="small">What you read or hear offline does not mark a lesson as done.</T>
      {offline ? null : fresh > 0 ? (
        <Button kind="quiet" label="Update" onPress={() => void downloads.start(plan!)} />
      ) : item.without > 0 ? (
        <Button kind="quiet" label="Get the rest" onPress={() => downloads.resume(slug)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
});
