import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import type { OrganizationDetail } from "../../src/shared/api/organizations.js";

// A learner can join an organisation's class with its code without being a member of the organisation
// (the default join mode). They are listed for the people who run those classes, but joining a class
// gives them no membership: no internal courses, no member pricing.

const app = createApp();
const tag = randomUUID().slice(0, 8);

type TestUser = { id: string; email: string; token: string };
const users: Record<"admin" | "mentorA" | "mentorB" | "member" | "visitorA" | "visitorB", TestUser> = {} as never;
let orgId = "";
let classA = "";
let classB = "";

const as = (who: keyof typeof users) => ({ Authorization: `Bearer ${users[who].token}` });
const detail = async (who: keyof typeof users) => {
  const res = await request(app).get(`/api/v1/organizations/${orgId}`).set(as(who));
  expect(res.status).toBe(200);
  return res.body.data as OrganizationDetail;
};

beforeAll(async () => {
  for (const key of Object.keys({ admin: 1, mentorA: 1, mentorB: 1, member: 1, visitorA: 1, visitorB: 1 }) as Array<keyof typeof users>) {
    const user = await prisma.user.create({ data: { email: `class-only-${key}-${tag}@test.local`, name: `User ${key}`, role: "MENTEE", emailVerified: new Date() } });
    users[key] = { id: user.id, email: user.email!, token: (await createSession(user.id)).sessionToken };
  }
  const org = await prisma.organization.create({
    data: {
      name: `Class Only Academy ${tag}`,
      slug: `class-only-${tag}`,
      type: "EDUCATION",
      members: {
        create: [
          { userId: users.admin.id, role: "ADMIN" },
          { userId: users.mentorA.id, role: "MENTOR" },
          { userId: users.mentorB.id, role: "MENTOR" },
          { userId: users.member.id, role: "LEARNER" },
        ],
      },
    },
  });
  orgId = org.id;
  classA = (await prisma.teachingClass.create({
    data: { name: "Cohort A", joinCode: `CA${tag}`.toUpperCase(), teacherId: users.mentorA.id, organizationId: orgId, members: { create: [{ userId: users.member.id }, { userId: users.visitorA.id }] } },
  })).id;
  classB = (await prisma.teachingClass.create({
    data: { name: "Cohort B", joinCode: `CB${tag}`.toUpperCase(), teacherId: users.mentorB.id, organizationId: orgId, members: { create: [{ userId: users.visitorB.id }] } },
  })).id;
});

afterAll(async () => {
  await prisma.teachingClass.deleteMany({ where: { id: { in: [classA, classB].filter(Boolean) } } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
  const userIds = Object.values(users).map((u) => u.id);
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("class students who are not organisation members", () => {
  it("lists every class-only student, with their classes, for an admin", async () => {
    const org = await detail("admin");
    const rows = org.classOnlyStudents.map((row) => ({ userId: row.userId, email: row.email, classIds: row.classIds }));
    expect(rows).toEqual(expect.arrayContaining([
      { userId: users.visitorA.id, email: users.visitorA.email, classIds: [classA] },
      { userId: users.visitorB.id, email: users.visitorB.email, classIds: [classB] },
    ]));
    expect(rows).toHaveLength(2);
    // A member who is also in a class stays in the members list only.
    expect(org.classOnlyStudents.some((row) => row.userId === users.member.id)).toBe(false);
  });

  it("shows a mentor only the students of the classes they teach", async () => {
    const org = await detail("mentorA");
    expect(org.classOnlyStudents.map((row) => row.userId)).toEqual([users.visitorA.id]);
  });

  it("shows a learner none", async () => {
    expect((await detail("member")).classOnlyStudents).toEqual([]);
  });

  it("does not make a class-only student an organisation member", async () => {
    const res = await request(app).get(`/api/v1/organizations/${orgId}`).set(as("visitorA"));
    expect(res.status).toBe(404);
    expect(await prisma.organizationMember.count({ where: { organizationId: orgId, userId: users.visitorA.id } })).toBe(0);
  });
});
