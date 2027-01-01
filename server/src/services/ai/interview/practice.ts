import type { CatalogCourseSummary } from "../../../shared/api/catalog.js";
import type { ReadyReport } from "../../../shared/api/interview-report.js";
import type { PracticeArea } from "../../../shared/api/interview-practice.js";

const keywords: Record<string, string[]> = {
  frontend: ["front end", "react", "css"], backend: ["back end", "node js", "django"],
  database: ["sql", "postgresql", "mongodb", "databases"], api: ["apis", "rest", "graphql"],
  architecture: ["software architecture", "component architecture"], debugging: ["debugging", "troubleshooting"],
  ml: ["machine learning", "deep learning"], llms: ["llm", "large language models"],
  prompting: ["prompt design"], rag: ["retrieval augmented generation", "vector search"],
  integration: ["ai integration", "model serving"], evaluation: ["mlops", "model evaluation"],
  problem: ["customer discovery"], market: ["market research"], business: ["business models", "pricing"],
  product: ["product management"], decisions: ["decision making"], execution: ["project management"],
  leadership: ["communication", "team management"], markup: ["html", "css"],
  javascript: ["js", "ecmascript"], frameworks: ["react", "angular", "vue", "next js"],
  state: ["redux", "zustand"], quality: ["web performance", "accessibility"],
  fundamentals: ["backend", "server side"], security: ["authentication", "authorization", "oauth"],
  scaling: ["scalability", "load balancing"], systems: ["distributed systems"],
};
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
type Course = Pick<CatalogCourseSummary, "title" | "slug" | "tags" | "subcategory">;

export function practiceAreas(report: Pick<ReadyReport, "topics" | "answers">, catalog: Course[]): PracticeArea[] {
  // Use the saved rubric decision so historical reports keep their original threshold.
  return report.topics.flatMap(({ weak, score, name, slug }) => {
    if (!weak || score === null) return [];
    const terms = [name, ...(keywords[slug] ?? [])];
    if (["frontend", "backend", "database", "api", "llms", "rag", "leadership", "security"].includes(slug)) terms.push(slug);
    const courses = catalog.flatMap((course) => {
      if (!course.title.trim() || !course.slug.trim()) return [];
      const fields = [course.title, ...course.tags, course.subcategory ?? ""].map(normalize);
      const match = terms.find(term => fields.some(field => (" " + field + " ").includes(" " + normalize(term) + " ")));
      return match ? [{ title: course.title, slug: course.slug, match }] : [];
    }).slice(0, 3);
    const suggestion = report.answers.filter(a => a.topic === slug).sort((a, b) => a.score - b.score)[0]?.improvement
      ?? "Practise explaining " + name + " using a concrete example.";
    return [{ topic: name, score, suggestion, courses }];
  }).sort((a, b) => a.score - b.score);
}
