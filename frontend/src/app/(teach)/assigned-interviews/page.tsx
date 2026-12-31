import type { Metadata } from "next";
import { serverApiFetch } from "@/lib/api-server";
import type { MentorAssignedInterviewView } from "@/shared/api/assigned-interviews";
import type { TeachWorkspace } from "@/shared/api/teach";
import { AssignedInterviewsManager } from "@/components/teach/assigned-interviews-manager";

export const metadata: Metadata = {
  title: "Assigned interviews",
};

type TeacherClassList = {
  classes?: Array<{ id: string; name: string }>;
};

export default async function TeachAssignedInterviewsPage() {
  const [interviewsRes, workspace, classesRes] = await Promise.all([
    serverApiFetch<{ interviews: MentorAssignedInterviewView[] }>("/api/v1/teach/interviews").catch(() => ({
      interviews: [],
    })),
    serverApiFetch<TeachWorkspace>("/api/v1/teach/workspace").catch(() => null),
    serverApiFetch<TeacherClassList>("/api/v1/teach/classes").catch(() => ({ classes: [] })),
  ]);

  const courses = (workspace?.courses ?? []).map((c) => ({ id: c.id, title: c.title }));
  const classes = (classesRes.classes ?? []).map((c) => ({ id: c.id, name: c.name }));

  return (
    <AssignedInterviewsManager
      initialInterviews={interviewsRes.interviews}
      courses={courses}
      classes={classes}
    />
  );
}
