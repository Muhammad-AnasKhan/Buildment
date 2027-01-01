// Course pictures are 1672 pixels wide. Drawn small at that size they each take 6 MB of the phone's memory, and a list
// of them scrolls in jumps. The website makes smaller copies of its own pictures, in a fixed list of widths. The app
// keeps to three of them, so that pages share the copies the phone already has, also without internet.
const WIDTHS = [384, 828, 1200];
const SHAPE = 16 / 9;

/** How wide a picture is drawn, in the phone's pixels, when it fills a box of this width and shape. */
export const pixelsFor = (width: number, ratio: number, density: number) => width * Math.max(1, SHAPE / ratio) * density;

export function pictureFor(url: string, pixels: number, site: string): string {
  if (!url.startsWith("/") || url.startsWith("//")) return new URL(url, site).href;
  const width = WIDTHS.find((each) => each >= pixels);
  return width ? `${site}/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75` : `${site}${url}`;
}
