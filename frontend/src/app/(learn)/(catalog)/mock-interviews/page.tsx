import type { Metadata } from "next";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { getSessionUser } from "@/server/auth/guards";
import { areaById } from "@/lib/learn-areas";
import { AreaHero, AreaPage } from "@/components/areas/area-page";
import { AssignedInterviewsList } from "@/components/voice/AssignedInterviewsList";
import { MockInterviewClient } from "@/components/voice/voice-hub-client";

export const metadata: Metadata = {
  title: "Mock interviews with AI",
  description:
    "Practice a spoken mock interview for backend, frontend, data, DevOps or behavioural questions. Get follow-up questions and written feedback, and keep every report.",
  alternates: { canonical: "/mock-interviews" },
  openGraph: { title: "Mock interviews on Edorax", url: "/mock-interviews", images: [SITE_SHARE_IMAGE] },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MockInterviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const area = areaById("interviews");
  const [query, user] = await Promise.all([searchParams, getSessionUser()]);

  return (
    <AreaPage>
      <AreaHero title={area.name} mood="happy" intro="Pick an interview and answer out loud. You get written feedback at the end, and every report stays here.">
        {user ? null : <p className="border-2 border-border bg-card px-4 py-2 text-base font-bold">Free account needed to start an interview. You can look around without one.</p>}
      </AreaHero>
      <div className="mt-8">
        {user ? <AssignedInterviewsList /> : null}
        <MockInterviewClient initialTopic={typeof query.topic === "string" ? query.topic : undefined} />
      </div>
    </AreaPage>
  );
}
