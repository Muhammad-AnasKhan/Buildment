import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { createSession } from "../../src/services/auth/session.js";
import { saveAiCredential } from "../../src/services/ai/credentials.js";
import { createCourseFixture, createOrganizationFixture } from "../helpers/fixtures.js";

const app = createApp();
let fx: Awaited<ReturnType<typeof createCourseFixture>>;
let mentorToken: string;
let otherLearnerId: string;
let otherLearnerToken: string;
let orgA: Awaited<ReturnType<typeof createOrganizationFixture>>;
let orgB: Awaited<ReturnType<typeof createOrganizationFixture>>;

beforeAll(async () => {
  fx = await createCourseFixture();
  const mentorSession = await createSession(fx.mentor.id, randomBytes(32).toString("hex"));
  mentorToken = mentorSession.sessionToken;

  const otherUser = await prisma.user.create({
    data: {
      email: `other-assigned-${fx.tag}@test.local`,
      name: "Other Learner",
      role: "MENTEE",
      emailVerified: new Date(),
    },
  });
  otherLearnerId = otherUser.id;
  const otherSession = await createSession(otherUser.id, randomBytes(32).toString("hex"));
  otherLearnerToken = otherSession.sessionToken;

  orgA = await createOrganizationFixture(fx.course.id, { maxEnrollments: 2 });
  orgB = await createOrganizationFixture(fx.course.id, { maxEnrollments: 2 });
  // Ensure the learner can start a voice session in tests regardless of platform key env vars.
  await saveAiCredential(
    fx.learner.id,
    { provider: "GEMINI", apiKey: "AIzaTestAssignedInterviewKey1234567890" },
    { purpose: "GENERAL", fetchImpl: async () => new Response("{}", { status: 200 }) }
  );
});

afterAll(async () => {
  await prisma.assignedMockInterview.deleteMany({
    where: {
      OR: [
        { createdById: fx.mentor.id },
        { organizationId: { in: [orgA.organization.id, orgB.organization.id] } },
      ],
    },
  });
  await prisma.user.deleteMany({ where: { id: otherLearnerId } });
  await orgB.cleanup();
  await orgA.cleanup();
  await fx.cleanup();
});

describe("assigned persona mock interviews (mentor + learner + Pathment integrations API)", () => {
  it("blocks learners from creating mentor-assigned interviews", async () => {
    const res = await request(app)
      .post("/api/v1/teach/interviews")
      .set("Authorization", `Bearer ${fx.learnerToken}`)
      .send({
        title: "Unauthorized attempt",
        interviewerRole: "Engineering Manager",
        mentorInstructions: "Probe ownership and system design trade-offs thoroughly.",
      });
    expect(res.status).toBe(403);
  });

  it("lets a mentor assign a persona interview, hides instructions/rubric from learner, blocks other learners, and locks server config on start", async () => {
    const secretInstruction = "UNIQUE_MENTOR_INSTRUCTION_DO_NOT_EXPOSE_TO_BROWSER";
    const secretRubric = "UNIQUE_PRIVATE_RUBRIC_DO_NOT_EXPOSE_TO_BROWSER";

    const created = await request(app)
      .post("/api/v1/teach/interviews")
      .set("Authorization", `Bearer ${mentorToken}`)
      .send({
        title: "Engineering Manager Ownership Round",
        interviewerRole: "Engineering Manager",
        interviewerName: "Morgan",
        learnerBrief: "Be ready to explain one production incident you owned.",
        mentorInstructions: secretInstruction,
        privateRubric: secretRubric,
        opening: "Hi, I am Morgan, the Engineering Manager. Walk me through your hardest incident.",
        mode: "interview",
        maxTurns: 8,
        maxMinutes: 15,
        learnerEmail: fx.learner.email,
        courseId: fx.course.id,
      });

    expect(created.status).toBe(201);
    const interview = created.body.data.interview;
    expect(interview.token).toBeTruthy();
    expect(interview.launchPath).toBe(`/mock-interviews/a/${interview.token}`);
    expect(interview.mentorInstructions).toBe(secretInstruction);

    // Target learner loads by direct token: receives safe brief and role, NEVER instructions or rubric.
    const learnerLoad = await request(app)
      .get(`/api/v1/voice/assigned/${interview.token}`)
      .set("Authorization", `Bearer ${fx.learnerToken}`);

    expect(learnerLoad.status).toBe(200);
    const rawJson = JSON.stringify(learnerLoad.body);
    expect(rawJson).not.toContain(secretInstruction);
    expect(rawJson).not.toContain(secretRubric);
    expect(learnerLoad.body.data.interview.interviewerRole).toBe("Engineering Manager");
    expect(learnerLoad.body.data.interview.interviewerName).toBe("Morgan");

    // Another learner is rejected with 403.
    const forbidden = await request(app)
      .get(`/api/v1/voice/assigned/${interview.token}`)
      .set("Authorization", `Bearer ${otherLearnerToken}`);
    expect(forbidden.status).toBe(403);

    // Target learner sees it in their assigned list (including when filtered by courseId).
    const listed = await request(app)
      .get(`/api/v1/voice/assigned?courseId=${fx.course.id}`)
      .set("Authorization", `Bearer ${fx.learnerToken}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data.interviews.some((item: { id: string }) => item.id === interview.id)).toBe(true);

    // Starting a session via assignedInterviewId locks server-side title, limits, and opening (ignores tampered client values).
    const started = await request(app)
      .post("/api/v1/voice/sessions")
      .set("Authorization", `Bearer ${fx.learnerToken}`)
      .send({
        mode: "recall",
        title: "Tampered Title",
        maxTurns: 20,
        maxMinutes: 30,
        assignedInterviewId: interview.id,
      });

    expect(started.status).toBe(201);
    const session = started.body.data.session;
    expect(session.assignedInterviewId).toBe(interview.id);
    expect(session.mode).toBe("interview");
    expect(session.title).toBe("Engineering Manager Ownership Round");
    expect(session.maxTurns).toBe(8);
    expect(session.maxDurationSeconds).toBe(15 * 60);
    expect(session.transcript[0].content).toContain("Morgan, the Engineering Manager");

    // Pausing the interview blocks learner access with 404 while mentor still sees it.
    const paused = await request(app)
      .patch(`/api/v1/teach/interviews/${interview.id}`)
      .set("Authorization", `Bearer ${mentorToken}`)
      .send({ isActive: false });
    expect(paused.status).toBe(200);
    expect(paused.body.data.interview.isActive).toBe(false);

    const afterPause = await request(app)
      .get(`/api/v1/voice/assigned/${interview.token}`)
      .set("Authorization", `Bearer ${fx.learnerToken}`);
    expect(afterPause.status).toBe(404);
  });

  it("supports Pathment / partner org assignment, idempotency, org isolation, and deactivation via /integrations/v1/interviews", async () => {
    const extId = `pathment-interview-${fx.tag}`;
    const payload = {
      student_email: fx.learner.email,
      title: "Pathment Hiring Manager Screening",
      interviewer_role: "Hiring Manager",
      interviewer_name: "Amina",
      learner_brief: "Discuss your capstone project architecture and trade-offs.",
      instructions: "Act as a friendly but thorough Hiring Manager evaluating system ownership and clarity.",
      private_rubric: "Look for measurable outcomes and clear trade-off reasoning.",
      mentor_id: "pathment-mentor-42",
      external_assignment_id: extId,
      max_turns: 10,
      max_minutes: 15,
    };

    const created = await request(app)
      .post("/integrations/v1/interviews")
      .set(orgA.headers)
      .send(payload);

    expect(created.status).toBe(201);
    expect(created.body.created).toBe(true);
    expect(created.body.launch_url).toContain(`/mock-interviews/a/${created.body.token}`);
    expect(created.body.interviewer_role).toBe("Hiring Manager");
    expect(created.body.status).toBe("not_started");

    // Idempotent retry with same external_assignment_id returns 200 and same interview_id.
    const replay = await request(app)
      .post("/integrations/v1/interviews")
      .set(orgA.headers)
      .send(payload);
    expect(replay.status).toBe(200);
    expect(replay.body.created).toBe(false);
    expect(replay.body.interview_id).toBe(created.body.interview_id);

    // Org A can look up and inspect the interview report.
    const lookup = await request(app)
      .get(`/integrations/v1/interviews?external_assignment_id=${encodeURIComponent(extId)}`)
      .set(orgA.headers);
    expect(lookup.status).toBe(200);
    expect(lookup.body.interviews).toHaveLength(1);

    const detail = await request(app)
      .get(`/integrations/v1/interviews/${created.body.interview_id}`)
      .set(orgA.headers);
    expect(detail.status).toBe(200);
    expect(detail.body.interview.interview_id).toBe(created.body.interview_id);

    // Org B cannot read Org A's interview (strict tenant isolation).
    const crossOrg = await request(app)
      .get(`/integrations/v1/interviews/${created.body.interview_id}`)
      .set(orgB.headers);
    expect(crossOrg.status).toBe(404);

    // Org A deactivates it -> learner gets 404 on launch token.
    const deactivated = await request(app)
      .post(`/integrations/v1/interviews/${created.body.interview_id}/deactivate`)
      .set(orgA.headers);
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.interview.is_active).toBe(false);

    const blockedLearner = await request(app)
      .get(`/api/v1/voice/assigned/${created.body.token}`)
      .set("Authorization", `Bearer ${fx.learnerToken}`);
    expect(blockedLearner.status).toBe(404);
  });
});
