import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { createCourseFixture } from "../helpers/fixtures.js";

// Who can open an organization's private course: its members, and students of a school's class.
// Outsiders cannot, and people who are removed stop being able to.

const app = createApp();
type Person = { id: string; email: string; token: string };
const people: Record<"admin" | "platform" | "employee" | "leaver" | "buyer" | "colleague" | "student" | "outsider", Person> = {} as never;
let company: Awaited<ReturnType<typeof createCourseFixture>>;
let school: Awaited<ReturnType<typeof createCourseFixture>>;
let companyId = "";
let schoolId = "";
let teamCode = "";
let classCode = "";

const as = (who: keyof typeof people) => ({ Authorization: `Bearer ${people[who].token}` });
const enroll = (who: keyof typeof people, courseId = company.course.id) => request(app).post("/api/v1/enrollments").set(as(who)).send({ courseId });
const read = (who: keyof typeof people, slug = company.course.slug) => request(app).get(`/api/v1/courses/${slug}/chapters/chapter-a`).set(as(who));
const join = (who: keyof typeof people, code = teamCode) => request(app).post(`/api/v1/classes/join/${code}`).set(as(who));

beforeAll(async () => {
  company = await createCourseFixture();
  school = await createCourseFixture();
  const domain = `${company.tag}.test.local`;
  for (const who of ["admin", "platform", "employee", "leaver", "buyer", "colleague", "student", "outsider"] as const) {
    const user = await prisma.user.create({
      data: { email: who === "colleague" ? `colleague@${domain}` : `${who}-${company.tag}@test.local`, name: who, role: who === "platform" ? "ADMIN" : "MENTEE", emailVerified: new Date() },
    });
    people[who] = { id: user.id, email: user.email!, token: (await createSession(user.id)).sessionToken };
  }

  companyId = (await prisma.organization.create({
    data: {
      name: "Acme", slug: `acme-${company.tag}`, type: "COMPANY", emailDomain: domain,
      members: { create: [
        { userId: people.admin.id, role: "ADMIN" },
        ...(["employee", "leaver", "buyer"] as const).map((who) => ({ userId: people[who].id, role: "LEARNER" as const })),
      ] },
    },
  })).id;
  schoolId = (await prisma.organization.create({
    data: { name: "School", slug: `school-${company.tag}`, type: "EDUCATION", members: { create: { userId: people.admin.id, role: "ADMIN" } } },
  })).id;
  await prisma.course.update({ where: { id: company.course.id }, data: { organizationId: companyId, visibility: "ORGANIZATION" } });
  await prisma.course.update({ where: { id: school.course.id }, data: { organizationId: schoolId, visibility: "ORGANIZATION" } });

  const create = async (organizationId: string, courseId: string) =>
    (await request(app).post("/api/v1/teach/classes").set(as("admin")).send({ name: "Team", courseIds: [courseId], organizationId })).body.data.joinCode as string;
  teamCode = await create(companyId, company.course.id);
  classCode = await create(schoolId, school.course.id);
});

afterAll(async () => {
  const organizationIds = [companyId, schoolId].filter(Boolean);
  const userIds = Object.values(people).map((person) => person.id);
  await prisma.teachingClass.deleteMany({ where: { organizationId: { in: organizationIds } } });
  await prisma.enrollment.deleteMany({ where: { userId: { in: userIds } } });
  await company.cleanup();
  await school.cleanup();
  await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("a private company course", () => {
  it("is closed to outsiders and open to employees", async () => {
    expect((await enroll("outsider")).status).toBe(404);
    expect((await read("outsider")).status).toBe(403);
    expect(await prisma.enrollment.count({ where: { userId: people.outsider.id } })).toBe(0);

    expect((await enroll("employee")).status).toBe(201);
    expect((await read("employee")).status).toBe(200);
  });
});

describe("joining with a code", () => {
  it("lets only the company's people into a company team under the default policy", async () => {
    const outsider = await join("outsider");
    expect(outsider.status).toBe(403);
    expect(outsider.body.code).toBe("ORGANIZATION_MEMBERSHIP_REQUIRED");
    expect(await prisma.teachingClassMember.count({ where: { userId: people.outsider.id } })).toBe(0);

    expect((await join("employee")).status).toBe(200);
  });

  it("adds someone on the company's email domain only once the company has proved it owns it", async () => {
    expect((await join("colleague")).status).toBe(403);
    await prisma.ssoConnection.create({
      data: { organizationId: companyId, domain: `${company.tag}.test.local`, domainToken: "t", domainVerifiedAt: new Date(), provider: "GOOGLE", clientId: "c", secretCiphertext: "s", secretIv: "s", secretAuthTag: "s" },
    });
    expect((await join("colleague")).status).toBe(200);
    expect(await prisma.organizationMember.count({ where: { organizationId: companyId, userId: people.colleague.id } })).toBe(1);
  });

  it("still lets a student without membership into a school's class and its private course", async () => {
    expect((await enroll("student", school.course.id)).status).toBe(404);
    expect((await join("student", classCode)).status).toBe(200);
    expect((await read("student", school.course.slug)).status).toBe(200);
  });
});

describe("removing someone", () => {
  it("closes the private course at once, and a new invite opens it again", async () => {
    expect((await join("leaver")).status).toBe(200);
    expect((await read("leaver")).status).toBe(200);
    expect((await request(app).delete(`/api/v1/organizations/${companyId}/members/${people.leaver.id}`).set(as("admin"))).status).toBe(204);
    expect((await read("leaver")).status).toBe(403);
    expect((await enroll("leaver")).status).toBe(404);

    const invite = await request(app).post(`/api/v1/organizations/${companyId}/invites`).set(as("admin")).send({ role: "LEARNER", email: people.leaver.email });
    const token = invite.body.data.url.split("/org-invite/")[1];
    expect((await request(app).post(`/api/v1/organizations/invites/${token}/accept`).set(as("leaver"))).status).toBe(200);
    expect((await join("leaver")).status).toBe(200);
    expect((await read("leaver")).status).toBe(200);
  });

  it("does the same when a platform admin removes them, and clears pending invites and join requests", async () => {
    const staleInvite = await prisma.organizationInvite.create({
      data: { organizationId: companyId, token: `stale-${company.tag}`, role: "ADMIN", email: people.leaver.email, expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const staleRequest = await prisma.organizationJoinRequest.create({
      data: { organizationId: companyId, userId: people.leaver.id, status: "PENDING" },
    });
    expect((await request(app).delete(`/api/v1/admin/organizations/${companyId}/members/${people.leaver.id}`).set(as("platform"))).status).toBeLessThan(300);
    expect((await read("leaver")).status).toBe(403);
    expect((await prisma.organizationInvite.findUniqueOrThrow({ where: { id: staleInvite.id } })).revokedAt).not.toBeNull();
    expect((await prisma.organizationJoinRequest.findUniqueOrThrow({ where: { id: staleRequest.id } })).status).toBe("REJECTED");
  });

  it("cancels a pending checkout enrollment in a private course when removed", async () => {
    await prisma.enrollment.upsert({
      where: { courseId_userId: { courseId: company.course.id, userId: people.colleague.id } },
      create: { courseId: company.course.id, userId: people.colleague.id, source: "SELF", lifecycle: "PAYMENT_REQUIRED", status: "ASSIGNED" },
      update: { lifecycle: "PAYMENT_REQUIRED", status: "ASSIGNED", organizationId: null },
    });
    expect((await request(app).delete(`/api/v1/organizations/${companyId}/members/${people.colleague.id}`).set(as("admin"))).status).toBe(204);
    const updated = await prisma.enrollment.findUniqueOrThrow({
      where: { courseId_userId: { courseId: company.course.id, userId: people.colleague.id } },
    });
    expect(updated.lifecycle).toBe("CANCELLED");
    expect((await enroll("colleague")).status).toBe(404);
  });

  it("keeps a course the person paid for themselves", async () => {
    await prisma.enrollment.create({
      data: { courseId: company.course.id, userId: people.buyer.id, source: "SELF", lifecycle: "ACTIVE", status: "IN_PROGRESS", payment: { create: { amountCents: 1000, status: "SUCCEEDED" } } },
    });
    expect((await request(app).delete(`/api/v1/organizations/${companyId}/members/${people.buyer.id}`).set(as("admin"))).status).toBe(204);
    expect((await read("buyer")).status).toBe(200);
  });
});
