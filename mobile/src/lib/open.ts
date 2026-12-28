import type { Href } from "expo-router";
import type { Place } from "./links";

/** A place in the app as an address the router understands. */
export function hrefFor(place: Place): Href {
  if (place.kind === "lesson") return { pathname: "/lesson/[course]/[chapter]", params: { course: place.course, chapter: place.chapter } };
  if (place.kind === "course") return { pathname: "/course/[slug]", params: { slug: place.course } };
  if (place.kind === "activity") return { pathname: "/activity", params: { path: place.path } };
  if (place.kind === "home") return "/";
  return `/${place.kind}`;
}
