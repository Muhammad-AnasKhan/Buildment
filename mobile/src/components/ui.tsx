import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type TextProps } from "react-native";
import { Dot } from "./dot";
import { color, font, radius, touch } from "./theme";

type Tone = "heading" | "title" | "body" | "label" | "small";

export function T({ tone = "body", style, ...props }: TextProps & { tone?: Tone }) {
  return <Text {...props} role={tone === "heading" ? "heading" : props.role} style={[styles[tone], style]} />;
}

export function Button({
  label,
  kind = "primary",
  busy,
  disabled,
  style,
  ...props
}: Omit<PressableProps, "children" | "style"> & { label: string; kind?: "primary" | "quiet" | "danger"; busy?: boolean; style?: object }) {
  return (
    <Pressable
      {...props}
      role="button"
      aria-busy={busy}
      disabled={disabled || busy}
      style={({ pressed }) => [styles.button, buttonLook[kind], pressed && buttonPressed[kind], disabled && !busy && styles.disabled, style]}
    >
      {busy ? <ActivityIndicator color={buttonText[kind].color} /> : null}
      <Text style={[styles.buttonText, buttonText[kind]]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <View role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} style={styles.track}>
      <View style={[styles.fill, { width: `${value}%` }]} />
    </View>
  );
}

export function Notice({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "error" }) {
  return (
    <View role={tone === "error" ? "alert" : undefined} style={[styles.notice, tone === "error" && styles.noticeError]}>
      <T tone="label" style={tone === "error" ? { color: color.danger } : undefined}>
        {children}
      </T>
    </View>
  );
}

/** A whole screen, or section, with nothing to list: loading, a problem, or simply empty. */
export function Empty({ title, text, action, busy, mood = "happy" }: { title: string; text?: string; action?: ReactNode; busy?: boolean; mood?: "happy" | "wave" | "sleep" }) {
  return (
    <View style={styles.empty}>
      {busy ? <ActivityIndicator size="large" color={color.cobalt} aria-label={title} /> : <Dot mood={mood} />}
      <T tone="title" style={styles.centered}>
        {title}
      </T>
      {text ? <T style={[styles.centered, { color: color.muted }]}>{text}</T> : null}
      {action}
    </View>
  );
}

const buttonLook = StyleSheet.create({
  primary: { backgroundColor: color.cobalt, borderColor: color.cobalt },
  quiet: { backgroundColor: color.card, borderColor: color.line },
  danger: { backgroundColor: color.card, borderColor: color.danger },
});
const buttonPressed = StyleSheet.create({
  primary: { backgroundColor: color.cobaltPressed },
  quiet: { backgroundColor: color.cobaltSoft },
  danger: { backgroundColor: color.dangerSoft },
});
const buttonText = { primary: { color: "#FFFFFF" }, quiet: { color: color.cobalt }, danger: { color: color.danger } };

const styles = StyleSheet.create({
  heading: { fontFamily: font.heading, fontSize: 24, lineHeight: 32, color: color.ink },
  title: { fontFamily: font.bold, fontSize: 18, lineHeight: 25, color: color.ink },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.ink },
  label: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: color.ink },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
  button: { minHeight: touch, borderRadius: radius, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 11, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  buttonText: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, textAlign: "center", flexShrink: 1 },
  disabled: { opacity: 0.5 },
  track: { height: 8, borderRadius: 2, backgroundColor: color.cobaltSoft, overflow: "hidden" },
  fill: { height: 8, backgroundColor: color.cobalt },
  notice: { borderRadius: radius, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, padding: 14 },
  noticeError: { borderColor: color.danger, backgroundColor: color.dangerSoft },
  empty: { alignItems: "center", justifyContent: "center", gap: 12, padding: 28, flexGrow: 1 },
  centered: { textAlign: "center" },
});
