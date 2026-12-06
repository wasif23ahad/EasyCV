import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAccountProfile, getAccountSummary } from "@/lib/mcp/queries";
import { AccountSettingsClient } from "@/components/settings/account-settings-client";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const [profile, summary] = await Promise.all([
    getAccountProfile(session.user.id),
    getAccountSummary(session.user.id),
  ]);

  if (!profile) {
    redirect("/sign-in");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account &amp; Data</h1>
        <p className="text-sm text-muted-foreground">
          Manage email verification, export a complete JSON copy of your EasyCV
          data, or permanently delete your account.
        </p>
      </div>

      <AccountSettingsClient profile={profile} summary={summary} />
    </div>
  );
}
