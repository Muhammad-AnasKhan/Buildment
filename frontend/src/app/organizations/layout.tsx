import { AnalyticsUser } from "@/components/posthog-provider";
import { getSessionUser } from "@/server/auth/guards";

export default async function OrganizationDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return <div className="flex min-h-dvh w-full bg-muted/20">
    {user ? <AnalyticsUser id={user.id} role={user.role} /> : null}
    <main className="min-w-0 w-full flex-1">{children}</main>
  </div>;
}
