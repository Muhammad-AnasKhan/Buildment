import { permanentRedirect } from "next/navigation";

export default async function LegacyFirstChapterPage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  permanentRedirect(`/catalog/${encodeURIComponent(courseSlug)}/preview`);
}
