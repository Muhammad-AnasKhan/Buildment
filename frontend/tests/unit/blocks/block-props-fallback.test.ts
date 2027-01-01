import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A lesson block with an id must render from the API's block state (the learner's saved answer, mentor
// feedback, a config without answers). The props written in the MDX are only for blocks with no id, such
// as the sample gallery: passing them on for a lesson block lost the saved state and sent answers to the browser.

const fetchBlockState = vi.fn();
vi.mock("@/blocks/block-state", () => ({ fetchBlockState }));
vi.mock("@/blocks/quiz/QuizClient", () => ({ QuizClient: function QuizClient() { return null; } }));
vi.mock("@/blocks/predict/PredictClient", () => ({ PredictClient: function PredictClient() { return null; } }));
vi.mock("@/blocks/open-question/OpenQuestionClient", () => ({ OpenQuestionClient: function OpenQuestionClient() { return null; } }));
vi.mock("@/blocks/code/CodeExerciseClient", () => ({ CodeExerciseClient: function CodeExerciseClient() { return null; } }));
vi.mock("@buildment/learning-ui/components/learn/pending-block-card", () => ({ PendingBlockCard: function PendingBlockCard() { return null; } }));

const { QuizComponent } = await import("@/blocks/quiz/Component");
const { PredictComponent } = await import("@/blocks/predict/Component");
const { OpenQuestionComponent } = await import("@/blocks/open-question/Component");
const { CodeExerciseComponent } = await import("@/blocks/code/Component");

type Rendered = ReactElement<Record<string, unknown>, { name: string }>;
const typeName = (el: unknown) => (el as Rendered).type.name;
const propsOf = (el: unknown) => (el as Rendered).props;

const options = [{ id: "a", label: "From the source" }, { id: "b", label: "It fails" }];

beforeEach(() => fetchBlockState.mockReset());

describe("quiz", () => {
  it("renders a lesson quiz from server state and never passes the answers", async () => {
    const state = { type: "QUIZ", config: { prompt: "Q", options, quizType: "single", allowRetry: true }, initialState: { selectedOptionIds: ["a"], isCorrect: true } };
    fetchBlockState.mockResolvedValue(state);
    const el = await QuizComponent({ id: "q1", prompt: "Q", options, correctOptionIds: ["a"] });
    expect(fetchBlockState).toHaveBeenCalledWith("q1", "QUIZ");
    expect(typeName(el)).toBe("QuizClient");
    expect(propsOf(el).initialState).toEqual(state.initialState);
    expect(propsOf(el)).not.toHaveProperty("correctOptionIds");
  });

  it("shows the pending card, not the props, when a lesson quiz has no server state", async () => {
    fetchBlockState.mockResolvedValue(null);
    const el = await QuizComponent({ id: "q1", prompt: "Q", options, correctOptionIds: ["a"] });
    expect(typeName(el)).toBe("PendingBlockCard");
    expect(JSON.stringify(propsOf(el))).not.toContain("correctOptionIds");
  });

  it("still renders a quiz with no id from its props (sample gallery)", async () => {
    const el = await QuizComponent({ prompt: "Q", options, correctOptionIds: ["a"] });
    expect(fetchBlockState).not.toHaveBeenCalled();
    expect(typeName(el)).toBe("QuizClient");
    expect(propsOf(el).correctOptionIds).toEqual(["a"]);
  });
});

describe("predict", () => {
  it("renders a lesson prediction from server state and never passes the answer", async () => {
    const state = { type: "PREDICT", config: { prompt: "P", options, allowRetry: true }, initialState: null };
    fetchBlockState.mockResolvedValue(state);
    const el = await PredictComponent({ id: "p1", prompt: "P", options, correctOptionId: "a" });
    expect(typeName(el)).toBe("PredictClient");
    expect(propsOf(el)).not.toHaveProperty("correctOptionId");
  });
});

describe("open question", () => {
  it("gives the learner their saved answer and the mentor's feedback", async () => {
    const initialState = { answer: "My first answer", status: "NEEDS_REVISION", feedback: "Mention TTLs." };
    fetchBlockState.mockResolvedValue({ type: "OPEN_QUESTION", config: { prompt: "Explain caching" }, initialState, group: { position: "single", index: 0, total: 1 } });
    const el = await OpenQuestionComponent({ id: "oq1", prompt: "Explain caching", minWords: 5 });
    expect(fetchBlockState).toHaveBeenCalledWith("oq1", "OPEN_QUESTION");
    expect(typeName(el)).toBe("OpenQuestionClient");
    expect(propsOf(el).initialState).toEqual(initialState);
  });

  it("renders an open question with no id from its props", async () => {
    const el = await OpenQuestionComponent({ prompt: "Explain caching" });
    expect(fetchBlockState).not.toHaveBeenCalled();
    expect(typeName(el)).toBe("OpenQuestionClient");
    expect(propsOf(el).initialState).toBeNull();
  });
});

describe("code exercise", () => {
  it("renders a lesson exercise from server state with the learner's saved code", async () => {
    const initialState = { source: "return 1;", isCorrect: false };
    fetchBlockState.mockResolvedValue({ type: "CODE", config: { prompt: "Write it" }, initialState });
    const el = await CodeExerciseComponent({ id: "c1", prompt: "Write it", starterCode: "", solution: "return 2;" });
    expect(typeName(el)).toBe("CodeExerciseClient");
    expect(propsOf(el).initialState).toEqual(initialState);
  });
});
