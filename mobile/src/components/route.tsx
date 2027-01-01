import { router } from "expo-router";
import { useMemo, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import type { SyllabusChapter, SyllabusModule } from "@/lib/api-types";
import { hrefFor } from "@/lib/open";
import { findChapters, routeOf, type StopState } from "@/lib/route";
import { Plug, Station, Upright } from "./cable";
import { LiveDot } from "./dot";
import { Icon } from "./icon";
import { useToTop } from "./screen";
import { color, font, gutter, radius, touch } from "./theme";
import { Rows, T } from "./ui";

const WORDS: Record<StopState, string> = { done: "done", here: "you are here", started: "in progress", todo: "not started", locked: "locked" };
/** Finished modules above the learner's own are folded into one line when there are this many. */
const MANY = 3;
const SEARCH_FROM = 20;
const MOST_FOUND = 40;

const finished = (module: SyllabusModule) => module.chapters.length > 0 && module.completedCount >= module.chapters.length;

/** A course's chapters along one cable, with Dot at the one to do next. */
export function Route({ course, modules, here, cheer }: { course: string; modules: readonly SyllabusModule[]; here: string | null; cheer: number }) {
  const [choices, setChoices] = useState<Record<string, boolean>>({});
  const [past, setPast] = useState(false);
  const [typed, setTyped] = useState("");
  const box = useRef<ComponentRef<typeof View>>(null);
  const toTop = useToTop();
  const { height } = useWindowDimensions();
  const holds = (module: SyllabusModule) => module.chapters.some((chapter) => chapter.slug === here);
  const isOpen = (module: SyllabusModule) => choices[module.id] ?? holds(module);

  const first = modules.findIndex((module) => !finished(module) || holds(module));
  const folded = !past && first >= MANY ? first : 0;
  const stops = routeOf(modules.slice(folded), here, isOpen);
  const found = useMemo(() => findChapters(modules, typed), [modules, typed]);
  const open = (chapter: SyllabusChapter) => router.push(hrefFor({ kind: "lesson", course, chapter: chapter.slug }));
  const total = modules.reduce((sum, module) => sum + module.chapters.length, 0);

  return (
    // While searching it stays a screen tall, so a short list of finds does not pull the field back down.
    <View ref={box} style={[styles.box, typed ? { minHeight: height } : null]}>
      {total >= SEARCH_FROM ? (
        <View style={styles.search}>
          <Icon name="search" size={19} color={color.muted} />
          <TextInput onFocus={() => toTop(box)} value={typed} onChangeText={setTyped} aria-label="Find a chapter" placeholder="Find a chapter" placeholderTextColor={color.muted} autoCorrect={false} returnKeyType="search" selectionColor={color.cobalt} style={styles.input} />
          {typed ? (
            <Pressable role="button" aria-label="Clear" hitSlop={14} onPress={() => setTyped("")}>
              <Icon name="close-circle" size={20} color={color.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {typed.trim() ? (
        found.length === 0 ? (
          <T style={{ color: color.muted }}>No chapter or module has “{typed.trim()}” in its title.</T>
        ) : (
          <Rows>
            {found.slice(0, MOST_FOUND).map(({ module, chapter }) => (
              <Pressable key={chapter.id} role="link" disabled={chapter.locked} aria-label={`${chapter.title}, ${module}`} onPress={() => open(chapter)} style={({ pressed }) => [styles.found, pressed && styles.pressed]}>
                <T tone="label" style={chapter.locked && { color: color.muted }}>
                  {chapter.title}
                </T>
                <T tone="small">{chapter.locked ? `${module}, locked` : module}</T>
              </Pressable>
            ))}
          </Rows>
        )
      ) : (
        <Rows>
          {folded > 0 ? (
            <Pressable role="button" aria-label={`Show the ${folded} modules you finished`} onPress={() => setPast(true)} style={({ pressed }) => [styles.stop, styles.module, pressed && styles.pressed]}>
              <Upright above={null} below>
                <Station state="done" number={folded} />
              </Upright>
              <View style={styles.words}>
                <T tone="title">{folded} modules finished</T>
              </View>
              <Icon name="chevron-down" size={20} color={color.muted} />
            </Pressable>
          ) : null}
          {stops.map((stop, index) => {
            const above = index === 0 && folded > 0 ? true : stop.above;
            if (stop.kind === "module") {
              const { module } = stop;
              const all = module.chapters.length;
              return (
                <Pressable
                  key={module.id}
                  role="button"
                  aria-expanded={stop.open}
                  aria-label={`${module.title}, ${module.completedCount} of ${all} done`}
                  onPress={() => setChoices((now) => ({ ...now, [module.id]: !stop.open }))}
                  style={({ pressed }) => [styles.stop, styles.module, pressed && styles.pressed]}
                >
                  <Upright above={above} below={stop.below}>
                    <Station state={stop.state} number={folded + modules.slice(folded).indexOf(module) + 1} />
                  </Upright>
                  <View style={styles.words}>
                    <T tone="title">{module.title}</T>
                    <T tone="small">{stop.state === "done" ? "Finished" : `${module.completedCount} of ${all} done`}</T>
                  </View>
                  <Icon name={stop.open ? "chevron-up" : "chevron-down"} size={20} color={color.muted} />
                </Pressable>
              );
            }
            const { chapter, state } = stop;
            const locked = state === "locked";
            const current = state === "here";
            return (
              <Pressable key={chapter.id} role="link" disabled={locked} aria-disabled={locked} aria-label={`${chapter.title}, ${WORDS[state]}`} onPress={() => open(chapter)} style={({ pressed }) => [styles.stop, current && styles.here, pressed && styles.pressed]}>
                <Upright above={above} below={stop.below}>
                  {current ? <LiveDot size={44} mood="wave" cheer={cheer} /> : <Plug state={state} />}
                </Upright>
                <View style={styles.words}>
                  <T tone="label" style={[locked && { color: color.muted }, current && { fontFamily: font.bold }]}>
                    {chapter.title}
                  </T>
                  {current ? <T tone="small">You are here</T> : locked && chapter.unlocksAfter ? <T tone="small">Opens after {chapter.unlocksAfter}</T> : null}
                </View>
              </Pressable>
            );
          })}
        </Rows>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 16 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: touch, paddingHorizontal: 14, borderRadius: radius, borderWidth: 1, borderColor: color.field, backgroundColor: color.card },
  input: { flex: 1, minHeight: touch, fontFamily: font.body, fontSize: 16, color: color.ink, outlineWidth: 0 },
  found: { gap: 2, paddingHorizontal: gutter, paddingVertical: 12, minHeight: touch + 12, justifyContent: "center" },
  stop: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: gutter, minHeight: 52 },
  module: { minHeight: 72 },
  words: { flex: 1, gap: 1, paddingVertical: 10 },
  here: { backgroundColor: color.cobaltSoft, minHeight: 68 },
  pressed: { backgroundColor: color.cobaltSoft },
});
