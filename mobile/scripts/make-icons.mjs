// Draws the app icons from the Edorax "x" mark. Run it again only when the mark changes:
//   node scripts/make-icons.mjs      (uses the sharp package installed for the website)
import { createRequire } from "node:module";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Next.js brings sharp with it, so ask from where Next.js is installed.
const next = realpathSync(fileURLToPath(new URL("../../frontend/node_modules/next/package.json", import.meta.url)));
const sharp = createRequire(next)("sharp");
const out = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));

const mark = (rise, fall, dot) => `
  <path d="M3683 -64 L4127 -508" stroke="${rise}" stroke-width="160" stroke-linecap="round" fill="none"/>
  <path d="M3683 -508 L3775 -416 M4035 -156 L4127 -64" stroke="${fall}" stroke-width="160" stroke-linecap="round" fill="none"/>
  <circle cx="4127" cy="-508" r="90" fill="${dot}"/>`;
/** The mark centred on a square, with `room` as the side of that square. The mark itself is about 620 wide. */
const icon = (room, background, colours) => {
  const [x, y] = [3905 - room / 2, -286 - room / 2];
  const fill = background ? `<rect x="${x}" y="${y}" width="${room}" height="${room}" fill="${background}"/>` : "";
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${room} ${room}">${fill}${mark(...colours)}</svg>`);
};

const brand = ["#2434E0", "#0A0F2C", "#FFC933"];
const white = ["#FFFFFF", "#FFFFFF", "#FFFFFF"];
const image = (svg, size) => sharp(svg, { density: 300 }).resize(size, size);
const draw = (svg, size, name) => image(svg, size).png().toFile(out(name));

// Apple refuses an app icon that has transparency.
await image(icon(1000, "#F6F7FB", brand), 1024).removeAlpha().png().toFile(out("icon.png"));
// Android may cut an adaptive icon to its middle two thirds.
await draw(icon(1500, null, brand), 1024, "adaptive-icon.png");
await draw(icon(760, null, white), 96, "notification.png");
await draw(icon(760, "#F6F7FB", brand), 48, "favicon.png");
const wordmark = readFileSync(new URL("../../frontend/public/brand/edorax-wordmark.svg", import.meta.url));
await sharp(wordmark, { density: 300 }).resize({ width: 880 }).png().toFile(out("splash.png"));
