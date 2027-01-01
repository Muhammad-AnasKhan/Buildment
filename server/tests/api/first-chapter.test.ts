import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { openChapterShows } from "../../src/services/catalog/first-chapter.js";
import { publicChapterSource } from "../../src/services/catalog/public-source.js";
import { ensureBaselineRelease } from "../../src/services/courses/releases.js";
import { createCourseFixture, QUIZ_CONFIG } from "../helpers/fixtures.js";

const app = createApp();
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let secondId = "";
let closedId = "";
const catalog = (path = "") => request(app).get(`/api/v1/catalog/${fx.course.slug}${path}`);
const state = (id: string) => request(app).get(`/api/v1/blocks/${id}/state`);
const attempt = (id: string, payload: object) => request(app).post(`/api/v1/blocks/${id}/try`).send(payload);

beforeAll(async () => {
  fx = await createCourseFixture();
  await prisma.course.update({ where: { id: fx.course.id }, data: { pricingType: "PAID", priceCents: 1000 } });
  const second = await prisma.chapter.create({
    data: { courseId: fx.course.id, moduleId: fx.chapterA.moduleId, slug: "chapter-c", title: "Chapter C", order: 3, source: "# C", publishedAt: new Date() },
  });
  secondId = `blk-c-${fx.tag}`;
  const laterModule = await prisma.module.create({ data: { courseId: fx.course.id, title: "Module 2", order: 2 } });
  const closed = await prisma.chapter.create({
    data: { courseId: fx.course.id, moduleId: laterModule.id, slug: "chapter-d", title: "Chapter D", order: 1, source: "# D", publishedAt: new Date() },
  });
  closedId = `blk-d-${fx.tag}`;
  await prisma.block.createMany({ data: [
    { id: secondId, chapterId: second.id, type: "QUIZ", order: 1, config: QUIZ_CONFIG },
    { id: closedId, chapterId: closed.id, type: "QUIZ", order: 1, config: QUIZ_CONFIG },
  ] });
});
afterAll(async () => {
  await prisma.block.deleteMany({ where: { id: { in: [secondId, closedId] } } });
  await fx.cleanup();
});

describe("publicChapterSource", () => {
  it("leaves only the id on every exercise, however its answer is written", () => {
    const source = [
      "# Title",
      '<Quiz id="q1" prompt="2 + 2?" options={[{"id":"a","label":"4 > 3"}]} correctOptionIds={["a"]} explanation="Because." />',
      '<Predict id="p1" prompt="Next?" correctOptionId="a" />',
      '<OpenQuestion prompt="Why?" sampleAnswer="Secret." />',
      '<CodeExercise\n  id="c1"\n  tests={[{"name":"adds","code":"if (add(1, 2) !== 3) throw 1"}]}\n  solution="return a + b"\n/>',
      '&lt;Quiz id="old" correctOptionIds="a" /&gt;',
      "```quiz\nquestion: Q\ncorrect: 1\n```",
      "```js\nconst solution = 1;\n```",
      '<ChapterRecap id="r1" />',
    ].join("\n\n");
    const out = publicChapterSource(source)!;
    expect(out).toContain('<Quiz id="q1" />');
    expect(out).toContain('<Predict id="p1" />');
    expect(out).toContain('<CodeExercise id="c1" />');
    expect(out).toContain('<ChapterRecap id="r1" />');
    expect(out).toContain("const solution = 1;");
    expect(out).not.toMatch(/correct|sampleAnswer|Secret|Because|return a \+ b|throw 1|"old"/);
  });

  it("serves nothing when the text cannot be read", () => {
    expect(publicChapterSource('<Quiz id="q" correctOptionIds={["a"]')).toBeNull();
  });
});

describe("the first-module preview of a paid course", () => {
  it("lists and opens the published chapters of module one without an account", async () => {
    const detail = await catalog();
    expect(detail.body.data.previewModule.chapters.map(({ slug }: { slug: string }) => slug)).toEqual(["chapter-a", "chapter-b", "chapter-c"]);
    const entry = await catalog("/preview");
    expect(entry.status).toBe(200);
    expect(entry.body.data).toMatchObject({ source: "# A", chapter: { slug: "chapter-a", lessonLabel: "01.01" }, course: { priceCents: 1000 } });
    expect((await catalog("/preview/chapter-c")).body.data).toMatchObject({ source: "# C", chapter: { slug: "chapter-c", lessonLabel: "01.03" } });
    expect((await catalog("/preview/chapter-b")).body.data).toMatchObject({ source: "# B", gradedAssessment: true });
    expect((await catalog("/preview/chapter-d")).body.data).toBeNull();
    expect((await catalog("/first-chapter")).body.data.chapter.slug).toBe("chapter-a");
  });

  it("shows inline practice without answers and protects graded and later-module blocks", async () => {
    const open = await state(secondId);
    expect(open.status).toBe(200);
    expect(JSON.stringify(open.body)).not.toContain("correctOptionIds");
    expect((await state(closedId)).status).toBe(401);
    expect((await state(fx.quizChapterBlocks[0].id)).status).toBe(401);
  });

  it("checks a quiz answer and stores nothing", async () => {
    const right = await attempt(secondId, { selected: ["a"] });
    expect(right.status).toBe(200);
    expect(right.body.data).toMatchObject({ isCorrect: true, explanation: "Basic arithmetic." });
    expect((await attempt(secondId, { selected: ["b"] })).body.data.isCorrect).toBe(false);
    expect(await prisma.response.count({ where: { blockId: secondId } })).toBe(0);
    expect(await prisma.blockStats.count({ where: { blockId: secondId } })).toBe(0);
  });

  it("opens a picture only when a preview chapter shows it", async () => {
    const shown = `${"a".repeat(32)}.png`;
    const hidden = `${"b".repeat(32)}.png`;
    const address = (name: string) => `/api/v1/media/courses/${fx.course.id}/content/${name}`;
    await prisma.chapter.updateMany({ where: { courseId: fx.course.id, slug: "chapter-c" }, data: { source: `# C\n\n![C](${address(shown)})` } });
    await prisma.chapter.updateMany({ where: { courseId: fx.course.id, slug: "chapter-d" }, data: { source: `# D\n\n![D](${address(hidden)})` } });
    expect(await openChapterShows(fx.course.id, shown)).toBe(true);
    expect(await openChapterShows(fx.course.id, hidden)).toBe(false);
    expect((await request(app).get(address(hidden))).status).toBe(401);
    expect((await request(app).get(address(shown))).status).not.toBe(401);
    await prisma.chapter.updateMany({ where: { courseId: fx.course.id, slug: "chapter-c" }, data: { source: "# C" } });
  });

  it("refuses answers anywhere else", async () => {
    expect((await attempt(closedId, { selected: ["a"] })).status).toBe(401);
    expect((await attempt(fx.quizChapterBlocks[0].id, { selected: ["a"] })).status).toBe(401);
    expect((await attempt("nope", { selected: ["a"] })).status).toBe(404);
    expect((await attempt(fx.mustReadBlock.id, { complete: true })).body).toMatchObject({ code: "ENROLL_TO_ANSWER" });
    expect((await request(app).post(`/api/v1/blocks/${fx.quizBlock.id}/respond`).send({ selected: ["a"] })).status).toBe(401);
    expect((await request(app).get(`/api/v1/courses/${fx.course.slug}/chapters/chapter-a`)).status).toBe(401);
  });

  it("is open for a signed-in person who is not enrolled", async () => {
    const res = await state(fx.quizBlock.id).set({ Authorization: `Bearer ${fx.unverifiedToken}` });
    expect(res.status).toBe(200);
    expect(res.body.data.initialState).toBeNull();
  });

  it("uses the first module of the active release", async () => {
    await prisma.$transaction((tx) => ensureBaselineRelease(tx, fx.course.id));
    expect((await catalog("/first-chapter")).body.data.chapter.slug).toBe("chapter-a");
    expect((await catalog("/preview/chapter-c")).body.data.chapter.slug).toBe("chapter-c");
    expect((await state(closedId)).status).toBe(401);
  });

  it("never enrolls a person who only reads, even one with a free place waiting", async () => {
    const before = await prisma.enrollment.count({ where: { courseId: fx.course.id } });
    await prisma.user.update({ where: { id: fx.unverified.id }, data: { role: "ADMIN" } });
    expect((await state(fx.quizBlock.id).set({ Authorization: `Bearer ${fx.unverifiedToken}` })).status).toBe(200);
    await prisma.user.update({ where: { id: fx.unverified.id }, data: { role: "MENTEE" } });
    expect(await prisma.enrollment.count({ where: { courseId: fx.course.id } })).toBe(before);
  });

  it("closes when the chapter is taken down", async () => {
    await prisma.chapter.update({ where: { id: fx.chapterA.id }, data: { archivedAt: new Date() } });
    try {
      expect((await catalog("/preview/chapter-a")).body.data).toBeNull();
      expect((await catalog("/preview/chapter-c")).body.data.chapter.slug).toBe("chapter-c");
      expect((await state(fx.quizBlock.id)).status).toBe(404);
    } finally {
      await prisma.chapter.update({ where: { id: fx.chapterA.id }, data: { archivedAt: null } });
    }
  });

  it("closes for a draft course and for a course inside an organization", async () => {
    await prisma.course.update({ where: { id: fx.course.id }, data: { visibility: "ORGANIZATION" } });
    expect((await catalog("/preview/chapter-c")).body).toMatchObject({ success: true, data: null });
    expect((await state(fx.quizBlock.id)).status).toBe(401);
    await prisma.course.update({ where: { id: fx.course.id }, data: { visibility: "PUBLIC", status: "DRAFT" } });
    expect((await catalog("/preview")).body.data).toBeNull();
    expect((await attempt(fx.quizBlock.id, { selected: ["a"] })).status).toBe(401);
    await prisma.course.update({ where: { id: fx.course.id }, data: { status: "PUBLISHED" } });
  });
});
