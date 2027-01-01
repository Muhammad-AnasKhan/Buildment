import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { setPlatformPolicyOverrides } from "../../src/services/organizations/policies.js";
import type { OrganizationPolicySettings } from "../../src/shared/api/organizations.js";

// An organisation admin turns certificates on for the organisation's own courses. They are issued in the
// organisation's name, which is saved on each certificate, and signed by the course's mentor. The platform-wide
// setting stays off throughout, and a course the organisation does not own is unaffected.

const app = createApp();
const tag = randomUUID().slice(0, 8);

type Who = "admin" | "mentor" | "ada" | "ben" | "cara";
const users = {} as Record<Who, { id: string; email: string; token: string }>;
let orgId = "";
let orgCourse = { id: "", slug: "" };
let otherCourse = { id: "", slug: "" };
const orgName = `Certificate Academy ${tag}`;

const as = (who: Who) => ({ Authorization: `Bearer ${users[who].token}` });
const myCertificate = (who: Who, slug: string) => request(app).get(`/api/v1/courses/${slug}/certificate`).set(as(who));
const policy = (overrides: Partial<OrganizationPolicySettings>): OrganizationPolicySettings => ({
  joinMode: "DOMAIN_AUTO_JOIN",
  instructorsCanCreateClasses: true,
  learnersCanJoinClasses: true,
  fullSeatBehavior: "UNPAID_JOIN",
  reportsEnabled: true,
  csvExportsEnabled: true,
  certificatesEnabled: false,
  ...overrides,
});

async function completedEnrollment(courseId: string, userId: string) {
  await prisma.enrollment.create({
    data: { courseId, userId, lifecycle: "COMPLETED", status: "COMPLETED", source: "DIRECT", startedAt: new Date(), completedAt: new Date(), percentComplete: 100 },
  });
}

beforeAll(async () => {
  for (const key of ["admin", "mentor", "ada", "ben", "cara"] as Who[]) {
    const user = await prisma.user.create({ data: { email: `org-cert-${key}-${tag}@test.local`, name: key === "mentor" ? "Mona Mentor" : `Learner ${key}`, role: "MENTEE", emailVerified: new Date() } });
    users[key] = { id: user.id, email: user.email!, token: (await createSession(user.id)).sessionToken };
  }
  orgId = (await prisma.organization.create({
    data: {
      name: orgName,
      slug: `org-cert-${tag}`,
      type: "EDUCATION",
      members: { create: [{ userId: users.admin.id, role: "ADMIN" }, { userId: users.mentor.id, role: "MENTOR" }, { userId: users.ada.id, role: "LEARNER" }, { userId: users.ben.id, role: "LEARNER" }, { userId: users.cara.id, role: "LEARNER" }] },
    },
  })).id;
  orgCourse = await prisma.course.create({
    data: { slug: `org-cert-course-${tag}`, title: "Academy Course", status: "PUBLISHED", mentorId: users.mentor.id, organizationId: orgId, publishedAt: new Date() },
    select: { id: true, slug: true },
  });
  otherCourse = await prisma.course.create({
    data: { slug: `org-cert-other-${tag}`, title: "Platform Course", status: "PUBLISHED", mentorId: users.mentor.id, publishedAt: new Date() },
    select: { id: true, slug: true },
  });
  for (const who of ["ada", "ben", "cara"] as Who[]) await completedEnrollment(orgCourse.id, users[who].id);
  await completedEnrollment(otherCourse.id, users.ada.id);
});

afterAll(async () => {
  const courseIds = [orgCourse.id, otherCourse.id].filter(Boolean);
  await prisma.certificate.deleteMany({ where: { courseId: { in: courseIds } } });
  await prisma.enrollment.deleteMany({ where: { courseId: { in: courseIds } } });
  await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
  const userIds = Object.values(users).map((u) => u.id);
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("organisation certificates", () => {
  it("offers no certificate while the organisation has not turned them on", async () => {
    const res = await myCertificate("ada", orgCourse.slug);
    expect(res.status).toBe(200);
    expect(res.body.data.eligibility.offered).toBe(false);
    expect(res.body.data.certificate).toBeNull();
  });

  it("lets only an organisation admin turn them on", async () => {
    const put = (who: Who) => request(app).put(`/api/v1/organizations/${orgId}/policy`).set(as(who)).send(policy({ certificatesEnabled: true }));
    expect((await put("mentor")).status).toBe(403);
    const res = await put("admin");
    expect(res.status).toBe(200);
    expect(res.body.data.effective.certificatesEnabled).toBe(true);
  });

  it("issues the certificate in the organisation's name, signed by the course's mentor", async () => {
    const res = await myCertificate("ada", orgCourse.slug);
    expect(res.body.data.eligibility).toMatchObject({ offered: true, eligible: true });
    expect(res.body.data.certificate).toMatchObject({ organization: orgName, issuerName: "Mona Mentor", recipientName: "Learner ada" });
    const saved = await prisma.certificate.findFirstOrThrow({ where: { courseId: orgCourse.id, userId: users.ada.id }, select: { organization: true, organizationId: true } });
    expect(saved.organization).toBe(orgName);
    expect(saved.organizationId).toBe(orgId);
  });

  it("names the organisation as the issuer on LinkedIn, in the learner's list and on the verify page", async () => {
    const issuer = (link: string) => new URL(link).searchParams;
    const mine = (await myCertificate("ada", orgCourse.slug)).body.data.certificate;
    expect(issuer(mine.linkedInAddUrl).get("organizationName")).toBe(orgName);
    expect(issuer(mine.linkedInAddUrl).has("organizationId")).toBe(false);
    const list = await request(app).get("/api/v1/certificates/mine").set(as("ada"));
    const listed = list.body.data.certificates.find((row: { code: string }) => row.code === mine.code);
    expect(issuer(listed.linkedInAddUrl).get("organizationName")).toBe(orgName);
    const verify = await request(app).get(`/api/v1/certificates/verify/${mine.code}`);
    expect(issuer(verify.body.data.certificate.linkedInAddUrl).get("organizationName")).toBe(orgName);
  });

  it("keeps the organisation as the issuer on LinkedIn if the course is later detached", async () => {
    const issuer = (link: string) => new URL(link).searchParams;
    const saved = await prisma.certificate.findFirstOrThrow({ where: { courseId: orgCourse.id, userId: users.ada.id }, select: { code: true } });
    await prisma.course.update({ where: { id: orgCourse.id }, data: { organizationId: null } });
    try {
      const mine = (await myCertificate("ada", orgCourse.slug)).body.data.certificate;
      expect(issuer(mine.linkedInAddUrl).get("organizationName")).toBe(orgName);
      expect(issuer(mine.linkedInAddUrl).has("organizationId")).toBe(false);
      const list = await request(app).get("/api/v1/certificates/mine").set(as("ada"));
      const listed = list.body.data.certificates.find((row: { code: string }) => row.code === saved.code);
      expect(issuer(listed.linkedInAddUrl).get("organizationName")).toBe(orgName);
      expect(issuer(listed.linkedInAddUrl).has("organizationId")).toBe(false);
      const verify = await request(app).get(`/api/v1/certificates/verify/${saved.code}`);
      expect(issuer(verify.body.data.certificate.linkedInAddUrl).get("organizationName")).toBe(orgName);
      expect(issuer(verify.body.data.certificate.linkedInAddUrl).has("organizationId")).toBe(false);
    } finally {
      await prisma.course.update({ where: { id: orgCourse.id }, data: { organizationId: orgId } });
    }
  });

  it("keeps the issued name when the organisation is renamed", async () => {
    await prisma.organization.update({ where: { id: orgId }, data: { name: `Renamed ${tag}` } });
    const code = (await prisma.certificate.findFirstOrThrow({ where: { courseId: orgCourse.id, userId: users.ada.id } })).code;
    const verify = await request(app).get(`/api/v1/certificates/verify/${code}`);
    expect(verify.status).toBe(200);
    expect(verify.body.data.certificate.organization).toBe(orgName);
    // A certificate issued after the rename carries the new name.
    expect((await myCertificate("ben", orgCourse.slug)).body.data.certificate.organization).toBe(`Renamed ${tag}`);
  });

  it("does not affect a course the organisation does not own", async () => {
    const res = await myCertificate("ada", otherCourse.slug);
    expect(res.body.data.eligibility.offered).toBe(false);
    expect(res.body.data.certificate).toBeNull();
  });

  it("can be switched off for the organisation by a platform override", async () => {
    await setPlatformPolicyOverrides(orgId, users.admin.id, { certificatesEnabled: false });
    const res = await myCertificate("cara", orgCourse.slug);
    expect(res.body.data.eligibility.offered).toBe(false);
    expect(res.body.data.certificate).toBeNull();
  });

  it("keeps a policy save from an older web app (no certificatesEnabled) from turning certificates off", async () => {
    await setPlatformPolicyOverrides(orgId, users.admin.id, {});
    const { certificatesEnabled: _omit, ...older } = policy({ certificatesEnabled: true });
    const res = await request(app).put(`/api/v1/organizations/${orgId}/policy`).set(as("admin")).send(older);
    expect(res.status).toBe(200);
    expect(res.body.data.settings.certificatesEnabled).toBe(true);
  });
});
