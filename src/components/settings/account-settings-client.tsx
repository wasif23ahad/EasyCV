"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { sendVerificationEmail, signOut } from "@/lib/auth/client";
import type { AccountProfile, McpAccountSummary } from "@/lib/mcp/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AccountSettingsClientProps {
  profile: AccountProfile;
  summary: McpAccountSummary;
}

const CONFIRM_PHRASE = "DELETE MY ACCOUNT";

export function AccountSettingsClient({
  profile,
  summary,
}: AccountSettingsClientProps) {
  const router = useRouter();

  const [resending, setResending] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleResendVerification() {
    setVerifyNotice(null);
    setVerifyError(null);
    setResending(true);
    try {
      const callbackURL = `${window.location.origin}/verify-email?verified=1`;
      const result = await sendVerificationEmail({
        email: profile.email,
        callbackURL,
      });
      if (result.error) {
        setVerifyError(
          result.error.message ?? "Could not send verification email.",
        );
        return;
      }
      setVerifyNotice(
        `Verification link sent to ${profile.email}. Check your inbox (or server logs in development).`,
      );
    } catch {
      setVerifyError("Could not reach the authentication server.");
    } finally {
      setResending(false);
    }
  }

  async function handleDownloadExport() {
    setExportError(null);
    setExporting(true);
    try {
      const res = await fetch("/api/v1/account/export", {
        method: "GET",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
          error?: string;
        } | null;
        setExportError(
          body?.message ?? body?.error ?? "Could not export your account data.",
        );
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName = match?.[1] ?? "easycv-account-export.json";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("Account JSON export downloaded");
    } catch {
      setExportError("Could not download your account export.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(null);
    if (confirmation !== CONFIRM_PHRASE) {
      setDeleteError(`Please type "${CONFIRM_PHRASE}" exactly to confirm.`);
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ confirmation }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
          error?: string;
        } | null;
        setDeleteError(
          body?.message ?? body?.error ?? "Could not delete your account.",
        );
        return;
      }

      try {
        await signOut();
      } catch {
        // Session is already removed server-side
      }
      router.push("/");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting your account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle>Profile &amp; Email Verification</CardTitle>
          <CardDescription>
            Your EasyCV account details and email verification status.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Name
              </p>
              <p className="mt-0.5 font-medium">{profile.name}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Email
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="font-medium">{profile.email}</span>
                {profile.emailVerified ? (
                  <Badge className="bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50">
                    Verified
                  </Badge>
                ) : (
                  <Badge className="bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50">
                    Unverified
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {!profile.emailVerified ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResendVerification}
                disabled={resending}
              >
                {resending
                  ? "Sending verification email..."
                  : "Resend verification email"}
              </Button>
            </div>
          ) : null}

          {verifyNotice ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              {verifyNotice}
            </p>
          ) : null}
          {verifyError ? (
            <p role="alert" className="text-destructive">
              {verifyError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle>Export Your Data</CardTitle>
          <CardDescription>
            Download a portable JSON snapshot of everything in your account:
            Master CV, CV versions, cover letters, tracked jobs, import history,
            and MCP token metadata (never secret hashes or passwords).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-2 rounded-md border bg-muted/30 p-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-muted-foreground">Master CV:</span>{" "}
              <strong>{summary.hasMasterCv ? "Saved" : "None"}</strong>
            </div>
            <div>
              <span className="text-muted-foreground">CV Versions:</span>{" "}
              <strong>{summary.cvVersionCount}</strong>
            </div>
            <div>
              <span className="text-muted-foreground">Cover Letters:</span>{" "}
              <strong>{summary.coverLetterCount}</strong>
            </div>
            <div>
              <span className="text-muted-foreground">Tracked Jobs:</span>{" "}
              <strong>{summary.jobCount}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={handleDownloadExport}
              disabled={exporting}
            >
              {exporting ? "Preparing JSON export..." : "Download JSON Export"}
            </Button>
          </div>

          {exportError ? (
            <p role="alert" className="text-destructive">
              {exportError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-destructive/40 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>
            Permanently delete your account, Master CV, tailored CV versions,
            cover letters, tracked jobs, MCP tokens, audit logs, and cached PDF
            files. This action cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="delete-confirmation">
                Type <strong>{CONFIRM_PHRASE}</strong> to confirm
              </Label>
              <Input
                id="delete-confirmation"
                type="text"
                autoComplete="off"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder={CONFIRM_PHRASE}
              />
            </div>

            {deleteError ? (
              <p role="alert" className="text-sm text-destructive">
                {deleteError}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="destructive"
              disabled={deleting || confirmation !== CONFIRM_PHRASE}
            >
              {deleting ? "Deleting account..." : "Permanently delete account"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
