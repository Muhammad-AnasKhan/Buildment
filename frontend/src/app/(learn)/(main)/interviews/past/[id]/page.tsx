import type { Metadata } from "next";
import { requireVerifiedUser } from "@/server/auth/guards";
import { PastReportView } from "./past-report-view";

export const metadata: Metadata = {
  title: "Interview report",
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function PastInterviewReportPage({ params }: PageProps) {
  await requireVerifiedUser();
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
      <PastReportView sessionId={id} />
    </main>
  );
}
