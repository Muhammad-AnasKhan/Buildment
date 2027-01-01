import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MockInterviewsRedirectPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const topic = typeof query.topic === "string" ? query.topic.trim() : "";
  redirect(topic ? `/interviews?topic=${encodeURIComponent(topic)}` : "/interviews");
}
