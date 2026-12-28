import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// An Expo release is built for one version of each native package. A newer one can arrive on its own through
// another package, and then the Android build fails after several minutes. This says so at once.
const read = (path: string) => JSON.parse(readFileSync(new URL(`../node_modules/${path}`, import.meta.url), "utf8"));
const parts = (version: string) => version.replace(/^[~^]/, "").split(".").map(Number);

function fits(version: string, range: string): boolean {
  const [major, minor, patch] = parts(version) as [number, number, number];
  const [wantMajor, wantMinor, wantPatch] = parts(range) as [number, number, number];
  if (range.startsWith("^")) return major === wantMajor && (minor > wantMinor || (minor === wantMinor && patch >= wantPatch));
  if (range.startsWith("~")) return major === wantMajor && minor === wantMinor && patch >= wantPatch;
  return version === range;
}

it("has the native packages this Expo release is built for", () => {
  const wanted = Object.entries(read("expo/bundledNativeModules.json") as Record<string, string>);
  const wrong: string[] = [];
  let found = 0;
  for (const [name, range] of wanted) {
    let version: string;
    try {
      version = read(`${name}/package.json`).version;
    } catch {
      continue; // Not installed.
    }
    found++;
    if (!fits(version, range)) wrong.push(`${name} is ${version}, Expo wants ${range}`);
  }
  expect(found).toBeGreaterThan(5);
  expect(wrong).toEqual([]);
});
