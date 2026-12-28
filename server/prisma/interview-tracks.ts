import type { PrismaClient } from "../src/generated/prisma/index.js";

type TrackSeed = {
  slug: string;
  name: string;
  description: string;
  questionGuidance: string;
  evaluationGuidance: string;
  topics: [slug: string, name: string, weight: number, criterion: string][];
};

const tracks: TrackSeed[] = [
  {
    slug: "full-stack",
    name: "Full Stack",
    description: "Trace a feature from a browser interaction through the API to storage and back.",
    questionGuidance: "Start with a feature the candidate shipped. Follow one request across layers and introduce a failure.",
    evaluationGuidance: "Look for consistent contracts across layers and evidence that the proposed fix works end to end.",
    topics: [
      ["frontend", "Frontend", 15, "Explains loading, error and recovery states."],
      ["backend", "Backend", 15, "Separates validation from business rules."],
      ["database", "Databases", 15, "Connects constraints and indexes to access patterns."],
      ["api", "API design", 20, "Defines the request, response and retry behavior."],
      ["architecture", "Application architecture", 20, "Explains service boundaries and failure propagation."],
      ["debugging", "Problem-solving", 15, "Isolates the failing layer using observable evidence."],
    ],
  },
  {
    slug: "ai-engineering",
    name: "AI Engineering",
    description: "Design a model-backed product and explain how you would measure its reliability.",
    questionGuidance: "Ask for a concrete model choice, then introduce a retrieval error and a latency budget.",
    evaluationGuidance: "Reward measurable baselines, reproducible experiments and explicit cost versus quality decisions.",
    topics: [
      ["ml", "AI and ML fundamentals", 15, "Chooses a baseline and avoids data leakage."],
      ["llms", "Language models", 15, "Relates context limits and sampling to output quality."],
      ["prompting", "Prompt engineering", 10, "Separates instructions from untrusted inputs."],
      ["rag", "Retrieval and RAG", 20, "Distinguishes retrieval misses from generation errors."],
      ["integration", "Model integration", 15, "Handles latency, invalid output and provider failures."],
      ["evaluation", "Evaluation and deployment", 25, "Defines a test set, release gates and monitoring."],
    ],
  },
  {
    slug: "founder",
    name: "Founder",
    description: "Explain whose problem you are solving and how you would test the business.",
    questionGuidance: "Ask for a customer story, then challenge one assumption under a limited runway.",
    evaluationGuidance: "Give credit for customer evidence, clear assumptions and decisions tied to measurable outcomes.",
    topics: [
      ["problem", "Problem identification", 20, "Describes a specific recurring customer pain."],
      ["market", "Market understanding", 15, "Identifies a reachable segment and existing alternatives."],
      ["business", "Business model", 15, "Connects pricing to acquisition and delivery costs."],
      ["product", "Product thinking", 15, "Scopes a small experiment to validate demand."],
      ["decisions", "Decision-making", 10, "Names evidence that would change a decision."],
      ["execution", "Execution strategy", 15, "Sets milestones consistent with available runway."],
      ["leadership", "Communication and leadership", 10, "Explains how the team resolves disagreement."],
    ],
  },
  {
    slug: "frontend",
    name: "Frontend",
    description: "Build an accessible interface that stays responsive as data changes.",
    questionGuidance: "Walk through a data-heavy screen, then ask about keyboard use and slow requests.",
    evaluationGuidance: "Prioritize observable user behavior, browser mechanics and measured improvements.",
    topics: [
      ["markup", "HTML and CSS", 15, "Uses semantic elements and adaptive layouts."],
      ["javascript", "JavaScript", 20, "Explains asynchronous ordering and stale responses."],
      ["frameworks", "Framework knowledge", 15, "Explains rendering and effect cleanup."],
      ["state", "State management", 15, "Distinguishes local state from shared server data."],
      ["architecture", "UI architecture", 15, "Defines component responsibilities and data flow."],
      ["quality", "Performance and accessibility", 20, "Measures rendering cost and verifies keyboard access."],
    ],
  },
  {
    slug: "backend",
    name: "Backend",
    description: "Design a reliable service that protects data and handles growing traffic.",
    questionGuidance: "Start with a write endpoint, then introduce concurrent requests and a failing dependency.",
    evaluationGuidance: "Check data invariants, authorization boundaries and recovery under load.",
    topics: [
      ["fundamentals", "Backend fundamentals", 10, "Explains request handling and resource limits."],
      ["api", "API development", 15, "Defines validation, errors and idempotency."],
      ["database", "Database design", 20, "Uses transactions and constraints to prevent races."],
      ["security", "Authentication and security", 15, "Checks identity and resource ownership separately."],
      ["scaling", "Scalability", 15, "Estimates bottlenecks and bounds queue growth."],
      ["systems", "System design", 15, "Explains consistency and failure recovery."],
      ["debugging", "Problem-solving", 10, "Tests a hypothesis using traces or metrics."],
    ],
  },
];

// Install whole rubrics atomically. Re-running the seed must preserve edited versions.
export async function seedInterviewTracks(prisma: PrismaClient) {
  await prisma.$transaction(async (tx) => {
    for (const [sortOrder, { topics, ...track }] of tracks.entries()) {
      if (topics.reduce((sum, topic) => sum + topic[2], 0) !== 100) {
        throw new Error(`Invalid weights for ${track.slug}`);
      }
      await tx.interviewTrack.upsert({
        where: { slug: track.slug },
        update: {},
        create: {
          ...track,
          sortOrder,
          topics: {
            create: topics.map(([slug, name, weight, criterion], index) => ({
              slug, name, weight, criteria: [criterion], sortOrder: index,
            })),
          },
        },
      });
    }
  });
}
