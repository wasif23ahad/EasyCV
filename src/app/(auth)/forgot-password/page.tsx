"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { requestPasswordReset } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const result = await requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });
      if (result.error) {
        setErrorMessage(
          result.error.message ?? "Could not send password reset email.",
        );
        return;
      }
      setSent(true);
    } catch {
      setErrorMessage("Could not reach the authentication server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md rounded-2xl border-border/80 bg-white shadow-sm">
        <CardHeader className="space-y-1.5">
          <Link href="/" className="mb-1 inline-flex items-center gap-2">
            <EasyCvBrandMark className="size-8 rounded-lg" />
            <span className="text-sm font-bold tracking-tight text-foreground">
              EasyCV
            </span>
          </Link>
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Enter the email address for your EasyCV account and we will send a
            password reset link.
          </CardDescription>
        </CardHeader>

        {sent ? (
          <CardContent className="space-y-3 text-sm">
            <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              If an account exists for <strong>{email}</strong>, a password
              reset link has been sent.
            </p>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/sign-in">Return to sign in</Link>
            </Button>
          </CardContent>
        ) : (
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              {errorMessage ? (
                <p role="alert" className="text-sm text-destructive">
                  {errorMessage}
                </p>
              ) : null}
            </CardContent>
            <CardFooter className="flex flex-col gap-3">
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Sending reset link..." : "Send reset link"}
              </Button>
              <Link
                href="/sign-in"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Back to sign in
              </Link>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
}
