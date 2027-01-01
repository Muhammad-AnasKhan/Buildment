/**
 * Runs the corporate (COMPANY) organization flow end to end through the real API and prints
 * PASS or FAIL for each expectation. Needs no running server. It writes throwaway rows and leaves
 * them there, so it only runs on a local database whose name ends in `_orgtest`.
 *
 *   DATABASE_URL=postgresql://…@localhost:5432/buildment_orgtest pnpm org:verify-corporate
 *
 * See docs/testing-org-corporate-flow.md.
 */
import request from "supertest";

// Set before the app loads its config, so this can never send email or start a payment.
process.env.AUTH_RESEND_KEY = "";
process.env.POLAR_ACCESS_TOKEN = "";
process.env.DISABLE_RATE_LIMITS = "true";
process.env.LOG_LEVEL = "silent";

const url = new URL(process.env.DATABASE_URL ?? "postgresql://unset/unset");
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.endsWith("_orgtest")) {
  console.error("Refusing to run: DATABASE_URL must be a local database whose name ends in _orgtest.");
  process.exit(2);
}

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/db/prisma.js");
const { createSession } = await import("../src/services/auth/session.js");
const { runDeadlineReminders } = await import("../src/services/notifications/deadline-reminders.js");

const app = createApp();
const tag = Date.now().toString(36);
const DAY = 24 * 60 * 60 * 1000;
type Method = "get" | "post" | "put" | "patch" | "delete";

let failed = 0;
function check(area: string, expectation: string, ok: boolean, got: unknown) {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  [${area}] ${expectation}${ok ? "" : `\n        got: ${JSON.stringify(got)}`}`);
}

// ─── People, courses and requests ────────────────────────────────────────────

async function person(name: string, role: "ADMIN" | "MENTOR" | "MENTEE" = "MENTEE") {
  const user = await prisma.user.create({ data: { email: `${name}-${tag}@orgtest.local`, name, role, emailVerified: new Date() } });
  return { id: user.id, email: user.email, name, token: (await createSession(user.id)).sessionToken };
}
type Person = Awaited<ReturnType<typeof person>>;

async function call(who: Person, method: Method, path: string, body?: object) {
  const req = request(app)[method](`/api/v1${path}`).set({ Authorization: `Bearer ${who.token}` });
  const res = await (body ? req.send(body) : req);
  return { status: res.status, data: res.body?.data, code: res.body?.code as string | undefined, text: res.text ?? "" };
}

async function must(who: Person, method: Method, path: string, body?: object) {
  const res = await call(who, method, path, body);
  if (res.status >= 400) throw new Error(`Setup step failed: ${method} ${path} -> ${res.status} ${res.text.slice(0, 200)}`);
  return res.data;
}

const platform = await person("platform", "ADMIN");
const author = await person("author", "MENTOR");
const [hr, hr2, lead, ali, sara, omar, outsider] = await Promise.all(["hr", "hr2", "lead", "ali", "sara", "omar", "outsider"].map((name) => person(name))) as [Person, Person, Person, Person, Person, Person, Person];

async function course(name: string, data: { organizationId?: string; visibility?: "ORGANIZATION"; pricingType: "FREE" | "PAID"; priceCents?: number }) {
  const row = await prisma.course.create({ data: { slug: `${name}-${tag}`, title: name, status: "PUBLISHED", publishedAt: new Date(), sequential: false, mentorId: author.id, ...data } });
  const modules = [];
  for (const order of [1, 2]) {
    const module = await prisma.module.create({ data: { courseId: row.id, title: `Module ${order}`, order } });
    const chapters = [];
    for (const n of [1, 2]) {
      chapters.push(await prisma.chapter.create({ data: { courseId: row.id, moduleId: module.id, slug: `m${order}c${n}`, title: `Lesson ${order}.${n}`, order: n, source: `# Lesson\n\nPRIVATE-${name}`, publishedAt: new Date() } }));
    }
    modules.push({ id: module.id, chapters });
  }
  return { id: row.id, slug: row.slug, modules };
}

const tokenOf = (inviteUrl: string) => inviteUrl.split("/org-invite/")[1]!;
const findEnrollment = (courseId: string, userId: string) => prisma.enrollment.findUnique({ where: { courseId_userId: { courseId, userId } } });

// ─── Setup and invites ───────────────────────────────────────────────────────

const orgId: string = (await must(platform, "post", "/admin/organizations", { name: `Acme ${tag}`, type: "COMPANY", mentorEmail: lead.email })).organization.id;
const org = `/organizations/${orgId}`;
await must(platform, "post", `/admin${org}/admins`, { email: hr.email });

const emailsBefore = await prisma.emailOutbox.count();
const invites = await must(hr, "post", `${org}/invites/bulk`, { role: "LEARNER", emails: [ali.email, sara.email, omar.email] });
check("invites", "inviting employees queues an email for each", (await prisma.emailOutbox.count()) - emailsBefore === 3, { queued: (await prisma.emailOutbox.count()) - emailsBefore });
check("invites", "an invite only works for the address it was sent to", (await call(outsider, "post", `/organizations/invites/${tokenOf(invites[0].url)}/accept`)).code === "WRONG_ACCOUNT", null);
for (const [index, who] of [ali, sara, omar].entries()) await must(who, "post", `/organizations/invites/${tokenOf(invites[index].url)}/accept`);
await must(hr2, "post", `/organizations/invites/${tokenOf((await must(hr, "post", `${org}/invites`, { role: "ADMIN", email: hr2.email })).url)}/accept`);

const lowerInvite = await call(hr, "post", `${org}/invites`, { role: "LEARNER", email: lead.email });
if (lowerInvite.status === 201) await call(lead, "post", `/organizations/invites/${tokenOf(lowerInvite.data.url)}/accept`);
const leadRole = (await prisma.organizationMember.findUniqueOrThrow({ where: { organizationId_userId: { organizationId: orgId, userId: lead.id } } })).role;
check("invites", "accepting an employee invite does not demote a team lead", leadRole === "MENTOR", { role: leadRole });

// ─── Team, deadline and learning ─────────────────────────────────────────────

const training = await course("training", { organizationId: orgId, visibility: "ORGANIZATION", pricingType: "FREE" });
const external = await course("external", { pricingType: "PAID", priceCents: 5000 });
const team = await must(hr, "post", "/teach/classes", { name: "Engineering", courseIds: [training.id, external.id], organizationId: orgId });
for (const who of [ali, sara, omar]) await must(who, "post", `/classes/join/${team.joinCode}`);
await must(hr, "put", `/teach/classes/${team.id}/due-dates`, { items: [{ moduleId: training.modules[0]!.id, dueAt: new Date(Date.now() - DAY).toISOString() }, { moduleId: training.modules[1]!.id, dueAt: new Date(Date.now() + 2 * DAY).toISOString() }] });

await runDeadlineReminders({ organizationIds: [orgId] });
check("deadlines", "employees are told about a deadline", (await prisma.notification.count({ where: { userId: { in: [ali.id, sara.id, omar.id] } } })) > 0, { notifications: 0 });
const omarOverdue = (await must(omar, "get", "/learner/org-training")).organizations[0]?.overdueCount;
check("deadlines", "an employee sees their own overdue module", omarOverdue === 1, { overdueCount: omarOverdue });

for (const chapter of training.modules.flatMap((module) => module.chapters)) await must(ali, "post", `/chapters/${chapter.id}/complete`, {});
for (const chapter of training.modules[0]!.chapters) await must(sara, "post", `/chapters/${chapter.id}/complete`, {});

// ─── Reports ─────────────────────────────────────────────────────────────────

const names = (rows: Array<{ memberName: string }>) => [...new Set(rows.map((row) => row.memberName))].sort();
const report = async (query = "") => must(hr, "get", `${org}/reports?courseId=${training.id}${query}`);
check("reports", "finishing every lesson counts as completed (no public review needed)", names(await report("&status=completed")).includes("ali"), { ali: (await findEnrollment(training.id, ali.id))?.percentComplete });
await must(ali, "put", `/courses/${training.slug}/rating`, { rating: 5, review: "Clear, practical lessons that I could apply right away." });
check("reports", "after the review the employee is completed", names(await report("&status=completed")).includes("ali"), null);
const completedInEnrollments = (await must(hr, "get", `${org}/enrollments`)).summary.completed;
check("reports", "Enrollments and Reports agree on completions", completedInEnrollments === 1, { enrollments: completedInEnrollments, reports: 1 });
check("reports", "someone who never opened the course is 'not started'", names(await report("&status=not_started")).includes("omar"), { notStarted: names(await report("&status=not_started")) });
check("reports", "the overdue filter lists exactly who is behind", names(await report("&status=overdue")).join() === "omar", names(await report("&status=overdue")));
check("reports", "CSV export works", (await call(hr, "get", `${org}/reports.csv`)).text.includes(ali.email), null);

// A lesson added after someone finished the course.
await prisma.chapter.create({ data: { courseId: training.id, moduleId: training.modules[0]!.id, slug: "m1c3", title: "Added later", order: 3, source: "# New", publishedAt: new Date() } });
const overdueNames = (await must(hr, "get", `${org}/company-dashboard`)).overdueEmployees.map((row: { name: string }) => row.name);
check("reports", "a completed employee is not listed as overdue in Compliance", !overdueNames.includes("ali"), { overdue: overdueNames });

// ─── Seats (the pool is inserted directly: buying needs Polar) ───────────────

await prisma.organizationSeatPool.create({ data: { organizationId: orgId, courseId: external.id, seats: 2 } });
for (const who of [ali, sara]) await must(hr, "post", `${org}/seats/members`, { courseId: external.id, userId: who.id });
check("seats", "the third person cannot take one of two seats", (await call(hr, "post", `${org}/seats/members`, { courseId: external.id, userId: omar.id })).code === "ORGANIZATION_SEATS_EXHAUSTED", null);
check("seats", "an admin can take a seat back", [200, 204].includes((await call(hr, "delete", `${org}/seats/members/${sara.id}?courseId=${external.id}`)).status), "no route releases a seat");

const seated = await course("seated-only", { pricingType: "PAID", priceCents: 5000 });
await prisma.organizationSeatPool.create({ data: { organizationId: orgId, courseId: seated.id, seats: 5 } });
await must(hr, "post", `${org}/seats/members`, { courseId: seated.id, userId: sara.id });
const seatedRows = (await must(hr, "get", `${org}/reports?courseId=${seated.id}`)).length;
check("seats", "a course assigned by seat shows in reports", seatedRows === 1, { rows: seatedRows });

const pooled = await course("team-seats", { pricingType: "PAID", priceCents: 5000 });
const pooledTeam = await must(hr, "post", "/teach/classes", { name: "Pooled", courseIds: [pooled.id], organizationId: orgId });
await prisma.organizationSeatPool.create({ data: { organizationId: orgId, courseId: pooled.id, seats: 2 } });
await must(hr, "post", `${org}/seats/classes`, { courseId: pooled.id, classId: pooledTeam.id });
let opened = 0;
for (const who of [ali, sara, omar]) {
  await call(who, "post", `/classes/join/${pooledTeam.joinCode}`);
  if ((await call(who, "get", `/courses/${pooled.slug}/chapters/m1c1`)).status === 200) opened += 1;
}
check("seats", "a team with 2 seats opens the paid course for at most 2 people", opened <= 2, { opened });

// ─── Access ──────────────────────────────────────────────────────────────────

const selfEnroll = await call(outsider, "post", "/enrollments", { courseId: training.id });
const outsiderRead = await call(outsider, "get", `/courses/${training.slug}/chapters/m1c1`);
check("access", "an outsider cannot enroll in or read a private company course", selfEnroll.status >= 400 && !outsiderRead.text.includes("PRIVATE-"), { enroll: selfEnroll.status, read: outsiderRead.status });
const outsiderJoin = await call(outsider, "post", `/classes/join/${team.joinCode}`);
check("access", "an outsider with a team code cannot join (default policy)", outsiderJoin.status >= 400, { status: outsiderJoin.status });

await must(hr, "delete", `/teach/classes/${team.id}/members/${omar.id}`);
await must(hr, "delete", `${org}/members/${ali.id}`);
const removedRead = await call(ali, "get", `/courses/${training.slug}/chapters/m1c1`);
check("access", "a removed employee cannot read private training", !removedRead.text.includes("PRIVATE-"), { status: removedRead.status });
check("access", "a removed employee loses the paid seat course", (await call(ali, "get", `/courses/${external.slug}/chapters/m1c1`)).status === 403, null);
check("access", "a removed employee cannot come back with the team code", (await call(ali, "post", `/classes/join/${team.joinCode}`)).status === 403, null);

const personal = await must(sara, "get", "/learner/dashboard?scope=personal");
check("access", "company training stays off the personal dashboard", !JSON.stringify(personal.courses).includes(training.id), "the company course is in dashboard.courses");

// ─── Roles and approvals ─────────────────────────────────────────────────────

await prisma.organizationMember.update({ where: { organizationId_userId: { organizationId: orgId, userId: lead.id } }, data: { role: "MENTOR" } });
const adminOnly = [`${org}/seats`, `${org}/audit-log`, `${org}/company-dashboard`, `${org}/enrollments`, `${org}/approvals`];
for (const [who, label, paths] of [[sara, "an employee", [...adminOnly, `${org}/reports`, `${org}/monitoring`]], [lead, "a team lead", adminOnly]] as const) {
  const open: string[] = [];
  for (const path of paths) if ((await call(who, "get", path)).status !== 403) open.push(path);
  check("roles", `${label} is kept out of admin data`, open.length === 0, open);
}
check("roles", "a team lead cannot open another lead's team", (await call(lead, "get", `/teach/classes/${team.id}`)).status === 404, null);

await must(hr, "put", `${org}/approval-workflows/MEMBER_REMOVE`, { enabled: true, requiredApprovals: 1, approverIds: [hr2.id] });
const held = await call(hr, "delete", `${org}/members/${omar.id}`);
const pending = (await must(hr2, "get", `${org}/approvals`)).find((row: { status: string }) => row.status === "PENDING");
const selfApprove = await call(hr, "post", `${org}/approvals/${pending?.id}/decision`, { verdict: "APPROVE" });
await must(hr2, "post", `${org}/approvals/${pending?.id}/decision`, { verdict: "APPROVE" });
const omarGone = !(await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: orgId, userId: omar.id } } }));
check("approvals", "a removal waits for a second admin, then runs", held.status === 202 && selfApprove.status === 403 && omarGone, { held: held.status, selfApprove: selfApprove.status, omarGone });

console.log(failed ? `\n${failed} expectation(s) failed.` : "\nAll expectations passed.");
await prisma.$disconnect();
process.exit(failed ? 1 : 0);
