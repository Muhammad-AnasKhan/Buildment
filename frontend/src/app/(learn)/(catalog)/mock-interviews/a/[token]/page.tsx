import type { Metadata } from "next";
import { AreaPage } from "@/components/areas/area-page";
import { AssignedInterviewRoom } from "@/components/voice/AssignedInterviewRoom";

export const metadata: Metadata = {
  title: "Assigned mock interview",
  description: "Open your mentor-assigned mock interview with preloaded interviewer persona and instructions.",
};

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function AssignedMockInterviewPage({ params }: PageProps) {
  const { token } = await params;
  return (
    <AreaPage>
      <div className="mx-auto w-full max-w-4xl">
        <AssignedInterviewRoom token={token} />
      </div>
    </AreaPage>
  );
}
