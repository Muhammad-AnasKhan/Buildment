import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** A picture beside words. An icon is a letter in a font, so without this a screen reader reads out its code. */
export const Icon = (props: { name: IconName; size: number; color: string }) => <Ionicons {...props} aria-hidden />;
