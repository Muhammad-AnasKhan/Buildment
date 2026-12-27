import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MockInterviewClient, VoiceHubClient } from "@/components/voice/voice-hub-client";
import { PastReport, pastSessions } from "@/components/voice/past-sessions";
import { topicsFor } from "@/components/voice/voice-topics";
import { TopicArt } from "@/components/voice/topic-art";
import type { VoiceSessionView } from "@/shared/voice/api";
import { VOICE_MODES } from "@/shared/voice/modes";

const render = (props: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(VoiceHubClient, props));

describe("VoiceHubClient", () => {
  it("starts with a plain list of the tutor modes, without mock interviews", () => {
    const html = render();
    expect(html).toContain("What do you want to do?");
    for (const title of ["Learn something new", "Handle a scenario", "Talk through an exercise", "Recall check"]) {
      expect(html).toContain(title);
    }
    expect(html).not.toContain("Mock interview");
    expect(html).not.toMatch(/[\u2014\u2013]/);
  });

  it("shows every topic of a mode at once, with nothing to swipe", () => {
    const html = render({ initialMode: "learn-new" });
    for (const label of ["System Design", "Git and version control", "JavaScript async"]) expect(html).toContain(label);
    expect(html).toContain("Your own topic");
    expect(html).toContain("All modes");
    expect(html).not.toContain("Swipe");
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("Let&#x27;s start");
    expect(html).not.toMatch(/[\u2014\u2013]/);
  });

  it("opens the call from a link to a topic", () => {
    const html = render({ initialMode: "learn-new", initialTopic: "git-basics" });
    expect(html).toContain("Git and version control");
    expect(html).toContain("Let&#x27;s start");
    expect(html).toContain("All topics");
    expect(html).not.toContain("JavaScript async");
  });

  it("shows the topics again when a link names a topic that does not exist", () => {
    expect(render({ initialMode: "learn-new", initialTopic: "gone" })).toContain("Your own topic");
  });

  it("has at least four topics for every mode", () => {
    for (const mode of VOICE_MODES) expect(topicsFor(mode).length, mode).toBeGreaterThanOrEqual(4);
  });
});

describe("MockInterviewClient", () => {
  const interview = (props: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(MockInterviewClient, props));

  it("goes straight to the interviews", () => {
    const html = interview();
    for (const topic of topicsFor("interview")) expect(html).toContain(topic.label.replace("&", "&amp;"));
    expect(html).not.toContain("All modes");
    expect(html).not.toContain("Learn something new");
  });

  it("opens one interview from a link", () => {
    expect(interview({ initialTopic: "sql-data" })).toContain("All interviews");
  });
});

describe("past sessions", () => {
  const row = (over: Partial<VoiceSessionView>): VoiceSessionView => ({
    id: "s1", mode: "interview", status: "FINISHED", title: "Mock interview: SQL and data", topic: null, courseId: null, chapterId: null, blockId: null,
    transcript: [], board: null, turnCount: 3, maxTurns: 10, maxDurationSeconds: 420, elapsedSeconds: 300, limitReached: false, canFinish: false,
    summary: { headline: "Clear answers", strengths: ["You named the index"], improvements: [], nextSteps: [] },
    startedAt: "2026-12-27T10:00:00.000Z", finishedAt: "2026-12-27T10:05:00.000Z", ...over,
  });

  it("keeps finished ones and ones left early, and hides calls where nothing was said", () => {
    const rows = [
      row({ id: "done" }),
      row({ id: "left", status: "ACTIVE", summary: null, finishedAt: null }),
      row({ id: "silent", status: "ACTIVE", summary: null, turnCount: 0 }),
      row({ id: "cancelled", status: "ABANDONED", summary: null }),
      row({ id: "tutor", mode: "recall" }),
    ];
    expect(pastSessions(rows, "interviews").map((s) => s.id)).toEqual(["done", "left"]);
    expect(pastSessions(rows, "tutors").map((s) => s.id)).toEqual(["tutor"]);
  });

  it("shows the saved report again", () => {
    const html = renderToStaticMarkup(createElement(PastReport, { session: row({}), backLabel: "All interviews", onBack: () => undefined, onFinished: () => undefined }));
    expect(html).toContain("Clear answers");
    expect(html).toContain("You named the index");
  });

  it("offers the report of an interview that was left early", () => {
    const html = renderToStaticMarkup(
      createElement(PastReport, { session: row({ status: "ACTIVE", summary: null, finishedAt: null }), backLabel: "All interviews", onBack: () => undefined, onFinished: () => undefined })
    );
    expect(html).toContain("Get my report");
  });
});

describe("TopicArt", () => {
  it("draws an illustration for a known topic and falls back to the mode drawing", () => {
    expect(renderToStaticMarkup(createElement(TopicArt, { id: "system-design", mode: "learn-new" }))).toContain("<svg");
    expect(renderToStaticMarkup(createElement(TopicArt, { id: "unknown-topic", mode: "recall" }))).toContain("<svg");
  });
});
