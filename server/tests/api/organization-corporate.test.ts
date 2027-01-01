import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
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

const api = (who: Name, method: "get" | "post" | "patch" | "delete", path: string, body?: object) => {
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
