import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { runDeadlineReminders } from "../../src/services/notifications/deadline-reminders.js";
import { createCourseFixture } from "../helpers/fixtures.js";

// A company running its own training: invites, handing over a team, seats, reports and the personal side.

const app = createApp();
const NAMES = ["admin", "lead", "second", "ali", "sara", "omar"] as const;
type Name = (typeof NAMES)[number];
const people = {} as Record<Name, { id: string; email: string; token: string }>;
let training: Awaited<ReturnType<typeof createCourseFixture>>;
let external: Awaited<ReturnType<typeof createCourseFixture>>;
let orgId = "";
let team = { id: "", joinCode: "" };

const api = (who: Name, method: "get" | "post" | "put" | "patch" | "delete", path: string, body?: object) => {
  const call = request(app)[method](`/api/v1${path}`).set({ Authorization: `Bearer ${people[who].token}` });
  return body ? call.send(body) : call;
};
const org = (path: string) => `/organizations/${orgId}${path}`;
const read = (who: Name) => api(who, "get", `/courses/${external.course.slug}/chapters/chapter-a`);
const emailsTo = (toEmail: string) => prisma.emailOutbox.findMany({ where: { toEmail, type: "organization.invite" } });
const roleOf = async (who: Name) => (await prisma.organizationMember.findUniqueOrThrow({ where: { organizationId_userId: { organizationId: orgId, userId: people[who].id } } })).role;
const newTeam = async (name: string, courseId: string) =>
  (await api("admin", "post", "/teach/classes", { name, courseIds: [courseId], organizationId: orgId })).body.data as { id: string; joinCode: string };

beforeAll(async () => {
  training = await createCourseFixture();
  external = await createCourseFixture();
  for (const name of NAMES) {
    const user = await prisma.user.create({ data: { email: `${name}-${training.tag}@test.local`, name, role: "MENTEE", emailVerified: new Date() } });
    people[name] = { id: user.id, email: user.email!, token: (await createSession(user.id)).sessionToken };
  }
  const role = (name: Name) => (name === "admin" ? "ADMIN" : name === "lead" || name === "second" ? "MENTOR" : "LEARNER");
  orgId = (await prisma.organization.create({
    data: { name: "Acme", slug: `corp-${training.tag}`, type: "COMPANY", members: { create: NAMES.map((name) => ({ userId: people[name].id, role: role(name) })) } },
  })).id;
  await prisma.course.update({ where: { id: training.course.id }, data: { organizationId: orgId, visibility: "ORGANIZATION" } });
  await prisma.course.update({ where: { id: external.course.id }, data: { pricingType: "PAID", priceCents: 5000 } });
  team = await newTeam("Engineering", training.course.id);
  for (const who of ["ali", "omar"] as const) expect((await api(who, "post", `/classes/join/${team.joinCode}`)).status).toBe(200);
});

afterAll(async () => {
  const userIds = Object.values(people).map((person) => person.id);
  await prisma.emailOutbox.deleteMany({ where: { toEmail: { contains: training.tag } } });
  await prisma.teachingClass.deleteMany({ where: { organizationId: orgId } });
  await prisma.enrollment.deleteMany({ where: { userId: { in: userIds } } });
  await training.cleanup();
  await external.cleanup();
  await prisma.organization.deleteMany({ where: { id: orgId } });
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("invites", () => {
  it("emails each address its own link, and nothing for a link shared by hand", async () => {
    const emails = [`new1-${training.tag}@test.local`, `new2-${training.tag}@test.local`];
    const bulk = await api("admin", "post", org("/invites/bulk"), { role: "LEARNER", emails });
    expect(bulk.status).toBe(201);
    for (const invite of bulk.body.data as Array<{ email: string; url: string }>) {
      const sent = await emailsTo(invite.email);
      expect(sent).toHaveLength(1);
      expect(sent[0]!.text).toContain(invite.url);
      expect(sent[0]!.html).toContain(invite.url);
    }
    const before = await prisma.emailOutbox.count({ where: { type: "organization.invite" } });
    expect((await api("admin", "post", org("/invites"), { role: "LEARNER", email: null })).status).toBe(201);
    expect(await prisma.emailOutbox.count({ where: { type: "organization.invite" } })).toBe(before);
  });

  it("can raise a member's role but never lower it", async () => {
    const accept = async (who: Name, role: "LEARNER" | "MENTOR") => {
      const invite = await api("admin", "post", org("/invites"), { role, email: people[who].email });
      expect((await api(who, "post", `/organizations/invites/${invite.body.data.url.split("/org-invite/")[1]}/accept`)).status).toBe(200);
    };
    await accept("lead", "LEARNER");
    expect(await roleOf("lead")).toBe("MENTOR");
    await accept("sara", "MENTOR");
    expect(await roleOf("sara")).toBe("MENTOR");
    await prisma.organizationMember.updateMany({ where: { organizationId: orgId, userId: people.sara.id }, data: { role: "LEARNER" } });
  });
});

describe("handing over a team", () => {
  const hand = (who: Name, to: Name) => api(who, "patch", `/teach/classes/${team.id}`, { teacherId: people[to].id });

  it("lets an admin give the team to another mentor, who can then run it", async () => {
    expect((await hand("admin", "lead")).status).toBe(200);
    expect((await api("lead", "get", `/teach/classes/${team.id}`)).status).toBe(200);
    expect((await hand("admin", "second")).status).toBe(200);
    expect((await api("lead", "get", `/teach/classes/${team.id}`)).status).toBe(404);
  });

  it("refuses a learner as the new lead, and refuses a lead who tries to hand it over", async () => {
    expect((await hand("admin", "sara")).status).toBe(422);
    expect((await hand("second", "lead")).status).toBe(403);
  });
});

describe("seats", () => {
  let paidTeam = { id: "", joinCode: "" };
  const inventory = async () => (await api("admin", "get", org("/seats"))).body.data[0] as { assigned: number; remaining: number; holders: Array<{ userId: string }> };

  it("opens a paid course only for people who got one of the team's seats", async () => {
    await prisma.organizationSeatPool.create({ data: { organizationId: orgId, courseId: external.course.id, seats: 2 } });
    paidTeam = await newTeam("Paid", external.course.id);
    // Ali is in the team before it gets seats; the others join afterwards.
    expect((await api("ali", "post", `/classes/join/${paidTeam.joinCode}`)).status).toBe(200);
    expect((await api("admin", "post", org("/seats/classes"), { courseId: external.course.id, classId: paidTeam.id })).status).toBe(201);
    for (const who of ["sara", "omar"] as const) expect((await api(who, "post", `/classes/join/${paidTeam.joinCode}`)).status).toBe(200);

    expect((await read("ali")).status).toBe(200);
    expect((await read("sara")).status).toBe(200);
    expect((await read("omar")).status).not.toBe(200);
    expect(await inventory()).toMatchObject({ assigned: 2, remaining: 0 });
  });

  it("can be taken back, which ends access and frees the seat for someone else", async () => {
    const release = (who: Name) => api(who, "delete", `${org("/seats/members/")}${people.sara.id}?courseId=${external.course.id}`);
    expect((await release("lead")).status).toBe(403);
    expect((await release("admin")).status).toBe(204);
    expect((await read("sara")).status).not.toBe(200);
    expect((await release("admin")).status).toBe(404);

    expect((await api("admin", "post", org("/seats/members"), { courseId: external.course.id, userId: people.omar.id })).status).toBe(201);
    expect((await read("omar")).status).toBe(200);
    expect((await inventory()).holders.map((holder) => holder.userId).sort()).toEqual([people.ali.id, people.omar.id].sort());
  });
});

describe("reports", () => {
  const rows = async (query: string, who: Name = "admin") => (await api(who, "get", org(`/reports?${query}`))).body.data as Array<{ memberId: string; team: string }>;
  const ids = async (query: string, who: Name = "admin") => (await rows(query, who)).map((row) => row.memberId);

  it("counts someone who joined but never opened the course as not started", async () => {
    expect(await ids(`courseId=${training.course.id}&status=not_started`)).toContain(people.omar.id);
    expect(await ids(`courseId=${training.course.id}&status=in_progress`)).not.toContain(people.omar.id);
  });

  it("agrees with Enrollments on who finished, and never lists them as overdue", async () => {
    await prisma.enrollment.update({
      where: { courseId_userId: { courseId: training.course.id, userId: people.ali.id } },
      data: { status: "COMPLETED", percentComplete: 100, completedAt: new Date(), lastActiveAt: new Date() },
    });
    const module = await prisma.module.findFirstOrThrow({ where: { courseId: training.course.id } });
    await prisma.teachingClassDueDate.create({ data: { classId: team.id, moduleId: module.id, dueAt: new Date(Date.now() - 86_400_000) } });

    expect(await ids(`courseId=${training.course.id}&status=completed`)).toEqual([people.ali.id]);
    const enrollments = (await api("admin", "get", org("/enrollments?status=COMPLETED"))).body.data;
    expect(enrollments.summary.completed).toBe(1);
    expect(enrollments.rows).toMatchObject([{ email: people.ali.email, lifecycle: "COMPLETED" }]);
    const overdue = (await api("admin", "get", org("/company-dashboard"))).body.data.overdueEmployees as Array<{ userId: string }>;
    expect(overdue.map((row) => row.userId)).toEqual([people.omar.id]);
  });

  it("shows a course given by seat outside any team to admins, not to mentors or team filters", async () => {
    await prisma.teachingClassMember.deleteMany({ where: { userId: people.omar.id, class: { name: "Paid" } } });
    const byCourse = `courseId=${external.course.id}`;
    expect(await rows(byCourse)).toEqual(expect.arrayContaining([expect.objectContaining({ memberId: people.omar.id, team: "" })]));
    expect(await ids(byCourse, "lead")).toEqual([]);
    expect(await ids(`${byCourse}&teamId=${team.id}`)).toEqual([]);
  });
});

describe("deadlines", () => {
  const HOUR = 3_600_000;
  const now = new Date();
  const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * HOUR);
  const setDue = (body: object) => api("second", "put", `/teach/classes/${team.id}/due-dates`, body);
  const setCourseDue = (dueAt: Date | null, courseId = training.course.id) => setDue({ courses: [{ courseId, dueAt: dueAt?.toISOString() ?? null }] });
  const remind = (hours = 0) => runDeadlineReminders({ now: hoursFromNow(hours), organizationIds: [orgId] });
  const sentTo = async (who: Name) => ({
    inApp: await prisma.notification.findMany({ where: { userId: people[who].id, type: "course.deadline" }, orderBy: { createdAt: "asc" } }),
    email: await prisma.emailOutbox.findMany({ where: { userId: people[who].id, type: "course.deadline" }, orderBy: { createdAt: "asc" } }),
  });

  it("can be set for a whole course, and shows as one deadline", async () => {
    const saved = await setCourseDue(hoursFromNow(80));
    expect(saved.status).toBe(200);
    expect(saved.body.data.courses[0].dueAt).toBe(hoursFromNow(80).toISOString());
    const mine = (await api("omar", "get", "/classes")).body.data.classes.find((row: { id: string }) => row.id === team.id);
    expect(mine.courses[0].dueDates).toContainEqual({ moduleId: null, title: "Whole course", dueAt: hoursFromNow(80).toISOString(), done: false });
    const book = (await api("second", "get", `/teach/classes/${team.id}/gradebook`)).body.data;
    expect(book.columns.find((column: { kind: string }) => column.kind === "course").dueAt).toBe(hoursFromNow(80).toISOString());

    expect((await setCourseDue(hoursFromNow(80), external.course.id)).status).toBe(422);
    expect((await setDue({})).status).toBe(400);
  });

  it("are reminded 3 days and 1 day before, once each, to people who are not done", async () => {
    await remind();
    expect((await sentTo("omar")).inApp).toHaveLength(0);

    await remind(10);
    await remind(11);
    const first = await sentTo("omar");
    expect(first.inApp.map((row) => row.title)).toEqual([`${training.course.title} is due in 3 days`]);
    expect(first.email.map((row) => row.subject)).toEqual([`${training.course.title} is due in 3 days`]);

    await remind(57);
    await remind(58);
    const second = await sentTo("omar");
    expect(second.inApp.map((row) => row.title)).toEqual([`${training.course.title} is due in 3 days`, `${training.course.title} is due in 1 day`]);
    expect(second.email).toHaveLength(2);

    await remind(81);
    expect((await sentTo("omar")).inApp).toHaveLength(2);
    // Ali finished the course.
    expect(await sentTo("ali")).toEqual({ inApp: [], email: [] });
  });

  it("remind again when moved, and respect a person's choice to mute course email", async () => {
    await prisma.notificationPreference.create({ data: { userId: people.omar.id, emailOptOut: ["course"], inAppOptOut: [] } });
    await setCourseDue(hoursFromNow(70));
    await remind();
    const sent = await sentTo("omar");
    expect(sent.inApp).toHaveLength(3);
    expect(sent.email).toHaveLength(2);
    await prisma.notificationPreference.delete({ where: { userId: people.omar.id } });
  });

  it("for modules name only the ones a person still has to finish", async () => {
    await setCourseDue(null);
    const modules = await prisma.module.findMany({ where: { courseId: training.course.id }, orderBy: { order: "asc" } });
    await setDue({ items: modules.map((module) => ({ moduleId: module.id, dueAt: hoursFromNow(20).toISOString() })) });
    await remind();
    const latest = (await sentTo("omar")).inApp.at(-1)!;
    expect(latest.title).toMatch(/due in 1 day$/);
    for (const module of modules) expect(latest.body).toContain(module.title);
    await setDue({ items: modules.map((module) => ({ moduleId: module.id, dueAt: null })) });
  });

  it("count as overdue for the whole course until it is completed", async () => {
    await setCourseDue(hoursFromNow(-24));
    const overdue = (await api("admin", "get", org("/company-dashboard"))).body.data.overdueEmployees;
    expect(overdue).toMatchObject([{ userId: people.omar.id, overdueModules: 1 }]);
    expect(await prisma.teachingClassMember.count({ where: { classId: team.id } })).toBe(2);
    const report = (await api("admin", "get", org(`/reports?courseId=${training.course.id}&status=overdue`))).body.data;
    expect(report).toMatchObject([{ memberId: people.omar.id, overdueModules: 1 }]);
    const omarsTraining = (await api("omar", "get", "/learner/org-training")).body.data.organizations[0];
    expect(omarsTraining.overdueCount).toBe(1);
    const monitoring = (await api("admin", "get", org("/monitoring"))).body.data;
    expect(monitoring.classes.find((row: { classId: string }) => row.classId === team.id)?.overdueCount).toBe(1);
    const book = (await api("second", "get", `/teach/classes/${team.id}/gradebook`)).body.data;
    expect(book.rows.find((row: { userId: string }) => row.userId === people.omar.id).cells[`c:${training.course.id}`].late).toBe(true);
    await setCourseDue(null);
  });
});

describe("the personal dashboard", () => {
  it("leaves out company courses and keeps the learner's own", async () => {
    const own = await createCourseFixture();
    try {
      await prisma.enrollment.create({ data: { courseId: own.course.id, userId: people.omar.id, source: "SELF", lifecycle: "ACTIVE", status: "IN_PROGRESS" } });
      const courses = async (query: string) => ((await api("omar", "get", `/learner/dashboard${query}`)).body.data.courses as Array<{ courseId: string }>).map((course) => course.courseId).sort();
      expect(await courses("?scope=personal")).toEqual([own.course.id]);
      // Certificates, progress and the leaderboard read the full list.
      expect(await courses("")).toEqual([own.course.id, training.course.id, external.course.id].sort());

      // A private company course enrolled directly (outside any team) also stays off the personal dashboard.
      expect((await api("sara", "post", "/enrollments", { courseId: training.course.id })).status).toBe(201);
      const saraCourses = async (query: string) => ((await api("sara", "get", `/learner/dashboard${query}`)).body.data.courses as Array<{ courseId: string }>).map((course) => course.courseId);
      expect(await saraCourses("?scope=personal")).not.toContain(training.course.id);
      expect(await saraCourses("")).toContain(training.course.id);
    } finally {
      await prisma.enrollment.deleteMany({ where: { courseId: own.course.id } });
      await own.cleanup();
    }
  });
});
