// Measures how smoothly the app scrolls on a test phone, with a full account, against the made-up server beside this file.
//   node e2e/scroll.mjs <apk built for that server> <folder for the report>
// The emulator draws without a graphics chip, so its times are longer than a phone's. Compare the lines with each other.
import { writeFileSync } from "node:fs";
import { adb, APP, find, key, look, picture, pictures, shell, size, sleep, tap, tapAt, type } from "./phone.mjs";
import { asked, EMAIL, more, PASSWORD, PORT, start } from "./server.mjs";

const [apk, out] = process.argv.slice(2);
pictures(out);
const report = [];
const say = (line) => (console.log(line), report.push(line), writeFileSync(`${out}/report.txt`, `${report.join("\n")}\n`));

const server = await start();
adb("root");
await sleep(3000);
adb("wait-for-device");
adb("reverse", `tcp:${PORT}`, `tcp:${PORT}`);
adb("install", "-r", apk);
shell(`pm clear ${APP}`);
for (const scale of ["window_animation_scale", "transition_animation_scale", "animator_duration_scale"]) shell(`settings put global ${scale} 0`);

const open = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`);
async function again(set) {
  Object.assign(more, { name: "Course", courses: 0, picture: null, chapters: 0, noCopies: false }, set);
  shell(`am force-stop ${APP}`);
  open();
  await find("Ports and connections", { seconds: 40 });
  await sleep(6000);
}

/** Flicks down the page and back up, then asks Android how long each frame took. */
async function measure(name, app = APP) {
  const { width, height } = size();
  const flick = async (from, to) => (shell(`input swipe ${width / 2} ${Math.round(height * from)} ${width / 2} ${Math.round(height * to)} 120`), await sleep(700));
  for (const round of ["first", "again"]) {
    shell(`dumpsys gfxinfo ${app} reset`);
    for (let index = 0; index < 6; index++) await flick(0.75, 0.3);
    if (round === "first") picture(name.replace(/\W+/g, "-"));
    for (let index = 0; index < 6; index++) await flick(0.3, 0.75);
    const all = shell(`dumpsys gfxinfo ${app}`);
    const value = (words) => new RegExp(`${words}: ([\\d.]+)`).exec(all)?.[1] ?? "?";
    const memory = /Graphics:\s+(\d+)/.exec(shell(`dumpsys meminfo ${app}`))?.[1];
    const native = /Native Heap:\s+(\d+)/.exec(shell(`dumpsys meminfo ${app}`))?.[1];
    say(`${name.padEnd(34)} ${round.padEnd(6)} frames ${value("Total frames rendered").padStart(4)}  late ${/Janky frames: (\d+ \([\d.]+%\))/.exec(all)?.[1] ?? "?"}  middle ${value("50th percentile")}  slow ${value("90th percentile")}  worst ${value("99th percentile")} ms  chip ${value("50th gpu percentile")}/${value("90th gpu percentile")}  uploads ${value("Number Slow bitmap uploads")}  ui ${value("Number Slow UI thread")}  draw ${value("Number Slow issue draw commands")}  memory ${Math.round((Number(native) || 0) / 1024)}+${Math.round((Number(memory) || 0) / 1024)} MB`);
  }
}
const tab = async (name) => {
  const { height } = size();
  await tapAt((look() ?? []).filter((node) => node.y > height * 0.88 && node.words.includes(name)).at(-1));
  await sleep(4000);
};

open();
await tap("Email", { seconds: 60, field: true });
type(EMAIL);
await tap("Password", { field: true });
type(PASSWORD);
key(66);
await find("Ports and connections", { seconds: 40 });

shell("am start -a android.settings.SETTINGS");
await sleep(4000);
await measure("the phone's own settings", "com.android.settings");

for (const [name, set] of [
  ["no pictures", {}],
  ["small pictures 304x228", { picture: [304, 228] }],
  ["website pictures 1672x941", { picture: [1672, 941] }],
]) {
  await again({ courses: 30, ...set });
  await measure(`Learn, ${name}`);
  await tab("Listen");
  await measure(`Listen, ${name}`);
  if (set.picture) continue;
  for (const other of ["Ranks", "You"]) {
    await tab(other);
    await measure(other);
  }
}

for (const chapters of [20, 300]) {
  await again({ name: "Long course", courses: 1, chapters });
  await tap("Long course 1", { scroll: true });
  await sleep(4000);
  await measure(`a course, ${chapters} chapters open`);
}

// A picture the website has no small copy of still shows, at full size. Its number is new to the phone.
asked.length = 0;
await again({ courses: 3, picture: [1600, 900], noCopies: true });
await find("Course 3", { scroll: true });
await sleep(3000);
picture("no-small-copies");
const full = asked.filter((line) => line.includes("/cover/")).length;
say(full === 3 ? "ok    without small copies the full pictures are used" : `FAIL  without small copies ${full} of 3 full pictures were asked for`);
server.close();
process.exit(full === 3 ? 0 : 1);
