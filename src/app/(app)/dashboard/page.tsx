import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function DashboardPage() {
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {currentSession?.user.name ?? "User"}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Foundation Ready</CardTitle>
          <CardDescription>
            Authentication and PostgreSQL schema are configured. Master CV,
            rendering, and MCP server arrive in Milestones 2–5.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Your account is active and ready for upcoming milestones.
        </CardContent>
      </Card>
    </div>
  );
}
