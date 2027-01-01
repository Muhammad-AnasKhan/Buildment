import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function AssignedMockInterviewRedirectPage({ params }: PageProps) {
  const { token } = await params;
  redirect(`/interviews/a/${encodeURIComponent(token)}`);
}
