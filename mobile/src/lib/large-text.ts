/** From this text size on, things that sit side by side go under each other. */
export const LARGE = 1.5;

/** About how wide the letters of the heading font get, in parts of the font size. The font is very wide. */
const WIDTHS: readonly (readonly [RegExp, number])[] = [
  [/[ijlI.,:'’-]/, 0.35],
  [/[mwMW]/, 1.25],
  [/[a-z]/, 0.83],
];
const OTHER = 0.97;
/** The font for everything else is this much narrower. */
const BODY = 0.75;

/** The width of the longest word, in parts of the font size. It may be a little more than the truth, hardly ever less. */
export function widestWord(words: string, font: "heading" | "body" = "heading"): number {
  const wide = (word: string) => [...word].reduce((sum, letter) => sum + (WIDTHS.find(([letters]) => letters.test(letter))?.[1] ?? OTHER), 0);
  return Math.max(0, ...words.split(/\s+|(?<=-)/).map(wide)) * (font === "body" ? BODY : 1);
}

/**
 * How many times larger words may get before the longest one no longer fits on one line. Past that, the phone
 * breaks the word in the middle. Never below 1: the normal size always stays.
 */
export function largestScale(words: string, fontSize: number, room: number, font?: "heading" | "body"): number | undefined {
  const widest = widestWord(words, font);
  return widest ? Math.max(1, room / (widest * fontSize)) : undefined;
}
