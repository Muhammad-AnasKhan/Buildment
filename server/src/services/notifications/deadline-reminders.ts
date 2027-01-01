import { prisma } from "../../db/prisma.js";
import { appBaseUrl } from "../email/send.js";
import { renderEmailTemplate } from "../email/render.js";
import { CONFIRMED_ENROLLMENT_WHERE, isEnrollmentCompleted } from "../enrollment/lifecycle.js";
import { buildLearnerModuleCompletionResolver, type DueDateModuleInput } from "../learner/org-training.js";
import { signalEmailQueued } from "./email-outbox.js";
import { notify, relayUnpushedNotifications } from "./service.js";

// Tells a company's employees about a team deadline 3 days and 1 day before it, run every hour by the
// scheduler. Everything due at the same moment in one course is one message, and people who finished
// are left out. The dedupe key holds the due date, so moving a deadline reminds people again.

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEADLINE_REMINDER_DAYS = [3, 1] as const;

/** Which reminder applies now: 3 from three days before, 1 in the last day, null outside that. */
export function deadlineReminderStep(dueAt: Date, now: Date): (typeof DEADLINE_REMINDER_DAYS)[number] | null {
  const left = dueAt.getTime() - now.getTime();
  if (left <= 0 || left > DEADLINE_REMINDER_DAYS[0] * DAY_MS) return null;
  return left <= DAY_MS ? 1 : 3;
}

const courseSelect = {
  id: true, title: true, slug: true, status: true, activeReleaseId: true, familySlug: true, variantFamily: true,
} as const;

/** One hourly pass. `organizationIds` limits it for tests and manual runs; the scheduler passes nothing. */
export async function runDeadlineReminders(options: { now?: Date; organizationIds?: string[] } = {}) {
  const now = options.now ?? new Date();
  const dueSoon = { gt: now, lte: new Date(now.getTime() + DEADLINE_REMINDER_DAYS[0] * DAY_MS) };
  const teams = await prisma.teachingClass.findMany({
    where: {
      archivedAt: null,
      organization: { type: "COMPANY", ...(options.organizationIds ? { id: { in: options.organizationIds } } : {}) },
      OR: [{ courses: { some: { dueAt: dueSoon } } }, { dueDates: { some: { dueAt: dueSoon } } }],
    },
    select: {
      id: true,
      name: true,
      members: { select: { user: { select: { id: true, email: true } } } },
      courses: { select: { dueAt: true, course: { select: courseSelect } } },
      dueDates: {
        where: { dueAt: dueSoon },
        select: { dueAt: true, module: { select: { id: true, contentKey: true, title: true, courseId: true, archivedAt: true } } },
      },
    },
  });

  const summary = { deadlines: 0, reminded: 0 };
  for (const team of teams) {
    for (const { course, dueAt: courseDueAt } of team.courses) {
      if (course.status !== "PUBLISHED") continue;
      const groups = new Map<number, { wholeCourse: boolean; modules: DueDateModuleInput[] }>();
      const groupAt = (at: Date) => {
        const group = groups.get(at.getTime()) ?? { wholeCourse: false, modules: [] };
        groups.set(at.getTime(), group);
        return group;
      };
      if (courseDueAt) groupAt(courseDueAt).wholeCourse = true;
      for (const due of team.dueDates) if (due.module.courseId === course.id) groupAt(due.dueAt).modules.push(due.module);

      for (const [at, group] of groups) {
        const dueAt = new Date(at);
        const step = deadlineReminderStep(dueAt, now);
        if (!step) continue;
        summary.deadlines += 1;
        summary.reminded += await remindTeam({ team, course, dueAt, step, now, ...group });
      }
    }
  }
  if (summary.reminded > 0) {
    await relayUnpushedNotifications();
    signalEmailQueued();
  }
  return summary;
}

type Reminder = {
  team: { id: string; name: string; members: Array<{ user: { id: string; email: string } }> };
  course: { id: string; title: string; slug: string; activeReleaseId: string | null; familySlug: string | null; variantFamily: unknown };
  dueAt: Date;
  step: number;
  now: Date;
  wholeCourse: boolean;
  modules: DueDateModuleInput[];
};

/** Sends one deadline's reminder to everyone in the team who still has work to do. Returns how many people. */
async function remindTeam({ team, course, dueAt, step, now, wholeCourse, modules }: Reminder): Promise<number> {
  const dedupeKey = `deadline:${team.id}:${course.id}:${dueAt.toISOString()}:${step}d`;
  const people = team.members.map((member) => member.user);
  const [notified, emailed, enrollments] = await Promise.all([
    prisma.notification.findMany({ where: { dedupeKey, userId: { in: people.map((person) => person.id) } }, select: { userId: true } }),
    prisma.emailOutbox.findMany({ where: { dedupeKey: { startsWith: `${dedupeKey}:` } }, select: { userId: true } }),
    prisma.enrollment.findMany({
      where: { courseId: course.id, userId: { in: people.map((person) => person.id) }, ...CONFIRMED_ENROLLMENT_WHERE },
      select: { userId: true, courseId: true, lifecycle: true, status: true, completedAt: true, releaseId: true, variantSlug: true, moduleVersions: true },
    }),
  ]);
  const reminded = new Set([...notified, ...emailed].map((row) => row.userId));
  const enrollmentOf = new Map(enrollments.map((row) => [row.userId, row]));

  // People with the same work left get the same message.
  const batches = new Map<string, { titles: string[]; enrolled: boolean; userIds: string[] }>();
  for (const { id: userId } of people) {
    const enrollment = enrollmentOf.get(userId);
    if (reminded.has(userId) || isEnrollmentCompleted(enrollment)) continue;
    let titles: string[] = [];
    if (!wholeCourse) {
      const resolve = await buildLearnerModuleCompletionResolver({ userId, courses: [course], enrollments: enrollment ? [enrollment] : [], dueModules: modules });
      titles = modules.flatMap((module) => {
        const state = resolve(module);
        return state && !state.done ? [state.title] : [];
      });
      if (!titles.length) continue;
    }
    const key = JSON.stringify([Boolean(enrollment), titles]);
    const batch = batches.get(key) ?? { titles, enrolled: Boolean(enrollment), userIds: [] };
    batch.userIds.push(userId);
    batches.set(key, batch);
  }

  const days = Math.ceil((dueAt.getTime() - now.getTime()) / DAY_MS);
  const when = `in ${days} ${days === 1 ? "day" : "days"}`;
  const due = `${dueAt.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC`;
  let count = 0;
  for (const { titles, enrolled, userIds } of batches.values()) {
    const what = titles.length === 0 ? course.title : titles.length === 1 ? titles[0]! : `${titles.length} modules in ${course.title}`;
    const title = `${what} ${titles.length > 1 ? "are" : "is"} due ${when}`;
    const body = `${team.name}: finish ${titles.length ? `${titles.join(", ")} in ${course.title}` : "the whole course"} by ${due}.`;
    const url = `${enrolled ? "/courses" : "/catalog"}/${course.slug}`;
    const link = `${appBaseUrl()}${url}`;
    const html = await renderEmailTemplate("remind-team-deadline", { teamName: team.name, courseTitle: course.title, titles, due, url: link });
    // One transaction, so a crash cannot leave the in-app notice without its email.
    await prisma.$transaction((tx) =>
      notify(
        {
          type: "course.deadline",
          recipients: userIds.map((userId) => ({ userId })),
          dedupeKey,
          title,
          body,
          url,
          courseId: course.id,
          email: () => ({ subject: title, html, text: `${body}\n\nOpen the course: ${link}` }),
        },
        { tx }
      )
    );
    count += userIds.length;
  }
  return count;
}
