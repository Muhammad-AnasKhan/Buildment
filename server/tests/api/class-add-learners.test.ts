import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import type { AddClassLearnersResult, ClassLearnerCandidatesView } from "../../src/shared/api/classes.js";

// A class teacher (or an organisation admin) adds the organisation's own learners to an organisation class.
// Only members with the LEARNER role can be added, and an email that is not one of them gets the same answer
// whether or not it has an account, so the endpoint reveals nothing about people outside the organisation.

const app = createApp();
const tag = randomUUID().slice(0, 8);

type Who = "admin" | "teacher" | "otherMentor" | "ada" | "ben" | "cara" | "outsider";
const users = {} as Record<Who, { id: string; email: string; token: string }>;
let orgId = "";
let classId = "";
let archivedClassId = "";
let personalClassId = "";
let courseId = "";

const as = (who: Who) => ({ Authorization: `Bearer ${users[who].token}` });
const add = (who: Who, id: string, body: { userIds?: string[]; emails?: string[] }) =>
  request(app).post(`/api/v1/teach/classes/${id}/members`).set(as(who)).send(body);

beforeAll(async () => {
  for (const key of ["admin", "teacher", "otherMentor", "ada", "ben", "cara", "outsider"] as Who[]) {
    const user = await prisma.user.create({ data: { email: `add-learners-${key}-${tag}@test.local`, name: `Person ${key}`, role: "MENTEE", emailVerified: new Date() } });
    users[key] = { id: user.id, email: user.email!, token: (await createSession(user.id)).sessionToken };
  }
  const org = await prisma.organization.create({
    data: {
      name: `Add Learners Academy ${tag}`,
      slug: `add-learners-${tag}`,
      type: "EDUCATION",
      members: {
        create: [
          { userId: users.admin.id, role: "ADMIN" },
          { userId: users.teacher.id, role: "MENTOR" },
          { userId: users.otherMentor.id, role: "MENTOR" },
          { userId: users.ada.id, role: "LEARNER" },
          { userId: users.ben.id, role: "LEARNER" },
          { userId: users.cara.id, role: "LEARNER" },
        ],
      },
    },
  });
  orgId = org.id;
  courseId = (await prisma.course.create({
    data: { slug: `add-learners-${tag}`, title: "Free Course", status: "PUBLISHED", pricingType: "FREE", mentorId: users.teacher.id, organizationId: orgId, publishedAt: new Date() },
  })).id;
  classId = (await prisma.teachingClass.create({
    data: { name: "Cohort", joinCode: `AL${tag}`.toUpperCase(), teacherId: users.teacher.id, organizationId: orgId, courses: { create: { courseId, order: 0 } }, members: { create: { userId: users.cara.id } } },
  })).id;
  archivedClassId = (await prisma.teachingClass.create({
    data: { name: "Old Cohort", joinCode: `AR${tag}`.toUpperCase(), teacherId: users.teacher.id, organizationId: orgId, archivedAt: new Date() },
  })).id;
  personalClassId = (await prisma.teachingClass.create({
    data: { name: "Personal", joinCode: `PE${tag}`.toUpperCase(), teacherId: users.teacher.id },
  })).id;
});

afterAll(async () => {
  await prisma.enrollment.deleteMany({ where: { courseId } });
  await prisma.teachingClass.deleteMany({ where: { id: { in: [classId, archivedClassId, personalClassId].filter(Boolean) } } });
  await prisma.course.deleteMany({ where: { id: courseId } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
  const userIds = Object.values(users).map((u) => u.id);
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("learner candidates for a class", () => {
  it("lists the organisation's learners who are not in the class yet", async () => {
    const res = await request(app).get(`/api/v1/teach/classes/${classId}/learner-candidates`).set(as("teacher"));
    expect(res.status).toBe(200);
    const ids = (res.body.data as ClassLearnerCandidatesView).candidates.map((row) => row.userId);
    expect(ids.sort()).toEqual([users.ada.id, users.ben.id].sort());
  });

  it("searches by name or email", async () => {
    const res = await request(app).get(`/api/v1/teach/classes/${classId}/learner-candidates?q=person%20ada`).set(as("teacher"));
    expect((res.body.data as ClassLearnerCandidatesView).candidates.map((row) => row.userId)).toEqual([users.ada.id]);
  });

  it("paginates matching candidates with limit and offset", async () => {
    const firstRes = await request(app)
      .get(`/api/v1/teach/classes/${classId}/learner-candidates?limit=1&offset=0`)
      .set(as("teacher"));
    expect(firstRes.status).toBe(200);
    const first = firstRes.body.data as ClassLearnerCandidatesView;
    expect(first.candidates).toHaveLength(1);
    expect(first.hasMore).toBe(true);
    expect(first.nextOffset).toBe(1);

    const secondRes = await request(app)
      .get(`/api/v1/teach/classes/${classId}/learner-candidates?limit=1&offset=1`)
      .set(as("teacher"));
    expect(secondRes.status).toBe(200);
    const second = secondRes.body.data as ClassLearnerCandidatesView;
    expect(second.candidates).toHaveLength(1);
    expect(second.hasMore).toBe(false);
    expect(second.nextOffset).toBeNull();

    const combined = [...first.candidates, ...second.candidates].map((row) => row.userId).sort();
    expect(combined).toEqual([users.ada.id, users.ben.id].sort());
  });

  it("is hidden from a mentor who does not teach the class", async () => {
    expect((await request(app).get(`/api/v1/teach/classes/${classId}/learner-candidates`).set(as("otherMentor"))).status).toBe(404);
  });
});

describe("adding learners to a class", () => {
  it("adds learners by id and by email, and enrols them in the class's free course", async () => {
    const res = await add("teacher", classId, { userIds: [users.ada.id], emails: [users.ben.email.toUpperCase()] });
    expect(res.status).toBe(200);
    const result = res.body.data as AddClassLearnersResult;
    expect(result.added.map((row) => row.userId).sort()).toEqual([users.ada.id, users.ben.id].sort());
    expect(result.alreadyInClass).toEqual([]);
    expect(result.notFound).toEqual([]);
    expect(await prisma.teachingClassMember.count({ where: { classId, userId: { in: [users.ada.id, users.ben.id] } } })).toBe(2);
    expect(await prisma.enrollment.count({ where: { courseId, userId: { in: [users.ada.id, users.ben.id] } } })).toBe(2);
  });

  it("reports who was already in the class", async () => {
    const result = (await add("teacher", classId, { userIds: [users.cara.id] })).body.data as AddClassLearnersResult;
    expect(result.added).toEqual([]);
    expect(result.alreadyInClass.map((row) => row.userId)).toEqual([users.cara.id]);
  });

  it("gives the same answer for a non-member, a mentor and an unknown email, and adds none of them", async () => {
    const unknown = `nobody-${tag}@test.local`;
    const res = await add("admin", classId, { emails: [users.outsider.email, users.otherMentor.email, unknown], userIds: [users.outsider.id] });
    expect(res.status).toBe(200);
    const result = res.body.data as AddClassLearnersResult;
    expect(result.added).toEqual([]);
    // Emails come back normalised to lower case.
    expect(result.notFound.sort()).toEqual([users.outsider.email, users.otherMentor.email, unknown].map((value) => value.toLowerCase()).sort());
    expect(result.skippedIds).toEqual([users.outsider.id]);
    expect(await prisma.teachingClassMember.count({ where: { classId, userId: { in: [users.outsider.id, users.otherMentor.id] } } })).toBe(0);
  });

  it("lets an organisation admin add to any class, but not another mentor or a learner", async () => {
    // Another mentor cannot tell the class exists; a learner is stopped by the teach-routes guard first.
    expect((await add("otherMentor", classId, { userIds: [users.ada.id] })).status).toBe(404);
    expect((await add("ada", classId, { userIds: [users.ben.id] })).status).toBe(403);
    expect((await add("admin", classId, { userIds: [users.ada.id] })).status).toBe(200);
  });

  it("refuses an archived class and a class outside an organisation", async () => {
    const archived = await add("teacher", archivedClassId, { userIds: [users.ada.id] });
    expect(archived.status).toBe(409);
    expect(archived.body.code).toBe("CLASS_ARCHIVED");
    const personal = await add("teacher", personalClassId, { userIds: [users.ada.id] });
    expect(personal.status).toBe(422);
    expect(personal.body.code).toBe("CLASS_NOT_IN_ORGANIZATION");
  });

  it("needs at least one learner", async () => {
    expect((await add("teacher", classId, {})).status).toBe(400);
  });

  it("rolls back the rejected learner when fullSeatBehavior is REJECT and no seat remains", async () => {
    const paidCourse = await prisma.course.create({
      data: { slug: `add-learners-paid-${tag}`, title: "Paid Course", status: "PUBLISHED", pricingType: "PAID", priceCents: 1000, currency: "USD", mentorId: users.teacher.id, organizationId: orgId, publishedAt: new Date() },
    });
    const seatClass = await prisma.teachingClass.create({
      data: { name: "Seated Cohort", joinCode: `SC${tag}`.toUpperCase(), teacherId: users.teacher.id, organizationId: orgId, courses: { create: { courseId: paidCourse.id, order: 0 } } },
    });
    await prisma.organizationSeatPool.create({ data: { organizationId: orgId, courseId: paidCourse.id, seats: 1 } });
    await prisma.organizationSeatAssignment.create({ data: { organizationId: orgId, courseId: paidCourse.id, classId: seatClass.id, assignedById: users.admin.id } });
    await prisma.organizationPolicy.upsert({
      where: { organizationId: orgId },
      create: { organizationId: orgId, fullSeatBehavior: "REJECT" },
      update: { fullSeatBehavior: "REJECT" },
    });
    try {
      const res = await add("teacher", seatClass.id, { userIds: [users.ada.id, users.ben.id] });
      expect(res.status).toBe(200);
      const result = res.body.data as AddClassLearnersResult;
      expect(result.added).toHaveLength(1);
      expect(result.noSeat).toHaveLength(1);
      expect(await prisma.teachingClassMember.count({ where: { classId: seatClass.id } })).toBe(1);
    } finally {
      await prisma.organizationPolicy.update({ where: { organizationId: orgId }, data: { fullSeatBehavior: "UNPAID_JOIN" } });
      await prisma.organizationSeatAssignment.deleteMany({ where: { organizationId: orgId, courseId: paidCourse.id } });
      await prisma.organizationSeatPool.deleteMany({ where: { organizationId: orgId, courseId: paidCourse.id } });
      await prisma.teachingClass.deleteMany({ where: { id: seatClass.id } });
      await prisma.course.deleteMany({ where: { id: paidCourse.id } });
    }
  });

  it("hides emails and rejects email paste for mentors when reportsEnabled is false", async () => {
    const emailClass = await prisma.teachingClass.create({
      data: { name: "Privacy Cohort", joinCode: `PR${tag}`.toUpperCase(), teacherId: users.teacher.id, organizationId: orgId },
    });
    await prisma.organizationPolicy.upsert({
      where: { organizationId: orgId },
      create: { organizationId: orgId, reportsEnabled: false },
      update: { reportsEnabled: false },
    });
    try {
      const mentorViewRes = await request(app).get(`/api/v1/teach/classes/${emailClass.id}/learner-candidates`).set(as("teacher"));
      expect(mentorViewRes.status).toBe(200);
      const mentorView = mentorViewRes.body.data as ClassLearnerCandidatesView;
      expect(mentorView.canAddByEmail).toBe(false);
      expect(mentorView.candidates.length).toBeGreaterThan(0);
      expect(mentorView.candidates.every((row) => row.email === null)).toBe(true);

      const searchByEmail = await request(app)
        .get(`/api/v1/teach/classes/${emailClass.id}/learner-candidates?q=${encodeURIComponent(users.ada.email)}`)
        .set(as("teacher"));
      expect((searchByEmail.body.data as ClassLearnerCandidatesView).candidates).toEqual([]);

      const mentorPaste = await add("teacher", emailClass.id, { emails: [users.ada.email] });
      expect(mentorPaste.status).toBe(403);

      const mentorById = await add("teacher", emailClass.id, { userIds: [users.ada.id] });
      expect(mentorById.status).toBe(200);
      expect((mentorById.body.data as AddClassLearnersResult).added[0]?.email).toBeNull();

      const adminViewRes = await request(app).get(`/api/v1/teach/classes/${emailClass.id}/learner-candidates`).set(as("admin"));
      const adminView = adminViewRes.body.data as ClassLearnerCandidatesView;
      expect(adminView.canAddByEmail).toBe(true);
      expect(adminView.candidates.find((row) => row.userId === users.ben.id)?.email).toBe(users.ben.email);
    } finally {
      await prisma.organizationPolicy.update({ where: { organizationId: orgId }, data: { reportsEnabled: true } });
      await prisma.teachingClass.deleteMany({ where: { id: emailClass.id } });
    }
  });
});
