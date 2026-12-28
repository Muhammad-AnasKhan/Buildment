import type { DashboardCourse } from "./api-types";
import { placeFor, type Place } from "./links";

/** Courses the learner can open here. One waiting for payment is left out: the app sells nothing. */
export function openCourses(courses: readonly DashboardCourse[]): DashboardCourse[] {
  return courses.filter((course) => course.state !== "PAYMENT_REQUIRED" && course.state !== "DROPPED");
}

/** The course to offer first: the first unfinished one, in the order the server ranked them. */
export function continueCourse(courses: readonly DashboardCourse[]): DashboardCourse | null {
  const open = openCourses(courses);
  return open.find((course) => course.state !== "COMPLETED" && course.state !== "NOT_STARTED") ?? open.find((course) => course.state !== "COMPLETED") ?? null;
}

/** Where a course's main button leads. The server picked the lesson; the app only finds its screen. */
export function nextPlace(course: Pick<DashboardCourse, "href" | "slug">, origin: string): Place {
  return placeFor(course.href, origin) ?? { kind: "course", course: course.slug };
}

/** "Docker in Practice: Run It, Build It" is a name and the words that explain it. */
export function splitTitle(title: string): { name: string; rest: string | null } {
  const at = title.indexOf(": ");
  return at > 0 ? { name: title.slice(0, at), rest: title.slice(at + 2) } : { name: title, rest: null };
}

export function stateLabel(course: Pick<DashboardCourse, "state" | "chaptersCompleted" | "chaptersTotal">): string {
  if (course.state === "COMPLETED") return "Finished";
  if (course.state === "NOT_STARTED") return course.chaptersTotal > 0 ? `${course.chaptersTotal} chapters` : "Not started";
  return `${course.chaptersCompleted} of ${course.chaptersTotal} chapters`;
}
