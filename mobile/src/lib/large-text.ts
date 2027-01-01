/** One letter of the heading font is at most about this wide, in parts of the font size. The font is very wide. */
const LETTER = 0.8;

/**
 * How many times larger a heading may get before its longest word no longer fits on one line. Past that, the
 * phone breaks the word in the middle. Never below 1: the normal size always stays.
 */
export function largestScale(words: string, fontSize: number, room: number): number | undefined {
  const longest = Math.max(0, ...words.split(/\s+|(?<=-)/).map((word) => word.length));
  return longest ? Math.max(1, room / (longest * LETTER * fontSize)) : undefined;
}
