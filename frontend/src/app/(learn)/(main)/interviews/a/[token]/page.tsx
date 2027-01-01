import type { Metadata } from "next";
import { requireVerifiedUser } from "@/server/auth/guards";
import { AssignedTokenRoom } from "./assigned-token-room";

export const metadata: Metadata = {
  title: "Assigned interview",
  description: "Open your mentor-assigned voice interview with preloaded persona and scoring report.",
};

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function AssignedInterviewTokenPage({ params }: PageProps) {
  await requireVerifiedUser();
  const { token } = await params;
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
      <AssignedTokenRoom token={token} />
    </main>
  );
}
