// Where the app talks to. The website address is the only setting: the website passes /api/v1 on to the
// API, so one address gives the app its data, its lessons and one shared sign-in.
//
// EXPO_PUBLIC_WEB_URL points a development copy at a website running on this computer.

const trim = (url: string) => url.replace(/\/+$/, "");

export const WEB_URL = trim(process.env.EXPO_PUBLIC_WEB_URL || "https://www.edorax.com");
export const API_URL = `${WEB_URL}/api/v1`;
export const NARRATION_URL = trim(process.env.EXPO_PUBLIC_NARRATION_URL || "https://audio.edorax.com");
