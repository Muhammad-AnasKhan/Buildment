// Edorax on a phone: cobalt on paper, ink for text, marker yellow only for small highlights.
export const color = {
  cobalt: "#2434E0",
  cobaltSoft: "#E8EBFF",
  cobaltLight: "#7A8BFF",
  ink: "#0A0F2C",
  paper: "#F6F7FB",
  card: "#FFFFFF",
  marker: "#FFC933",
  muted: "#46507A",
  line: "#DCE0F2",
  /** The edge of a box to type in. Darker than a line, so the box is easy to find. */
  field: "#7C86B2",
  /** The part of a cable that is not live yet. */
  wire: "#C3CAEA",
  /** The empty part of a bar on ink. */
  track: "#2A3157",
  /** Quieter text on ink. */
  onInk: "#AAB3DE",
  danger: "#B3261E",
  dangerSoft: "#FBE9E7",
  ok: "#0B6B45",
} as const;

export const font = {
  heading: "Unbounded_700Bold",
  body: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  bold: "DMSans_700Bold",
} as const;

export const radius = 4;
/** The smallest comfortable touch target. */
export const touch = 48;
/** Text stays readable on a tablet. */
export const pageWidth = 640;
/** Space at the sides of a page. Pictures may run through it. */
export const gutter = 20;
