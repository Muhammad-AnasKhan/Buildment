import { readRubric, type InterviewEvaluation, type TrackRubric } from "./evaluation.js";

// Bump when changing weights, topic coverage, or rounding rules.
export const scoringVersion = 1;
const components = { accuracy: 50, reasoning: 30, application: 20 } as const;

function points(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("Invalid assessment mark");
  return value;
}

export function scoreInterview(review: InterviewEvaluation, input: TrackRubric) {
  const rubric = readRubric(input);
  const groups = new Map(rubric.topics.map(({ slug }) => [slug, { total: 0, count: 0 }]));
  if (!review.answers.length) throw new Error("No assessed answers");

  const answers = review.answers.map((answer, i) => {
    const group = groups.get(answer.topic);
    if (!group || answer.answer !== i + 1) throw new Error("Assessment does not match the interview");
    // Store hundredths of a point until display. Never feed rounded answer scores into the total.
    const units = points(answer.accuracy) * components.accuracy +
      points(answer.reasoning) * components.reasoning + points(answer.application) * components.application;
    group.count++;
    group.total += units;
    return { ...answer, score: Math.round(units / 100) };
  });

  let weighted = 0;
  let coveredWeight = 0;
  const topics = rubric.topics.map(({ slug, name, weight }) => {
    const { count, total } = groups.get(slug)!;
    const score = count ? Math.round(total / (count * 100)) : null;
    if (count) {
      weighted += weight * total / count;
      coveredWeight += weight;
    }
    return { slug, name, weight, count, score, weak: score !== null && score < rubric.weakBelow };
  });

  return {
    overallScore: Math.round(weighted / (100 * coveredWeight)),
    topics, answers, coveredWeight, scoringVersion, rubricVersion: rubric.rubricVersion,
  };
}
