"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { signIn, signUp } from "@/lib/auth/client";
import {
  clearGuestDraft,
  loadGuestDraft,
} from "@/lib/editor/guest-draft";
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

interface AuthFormProps {
  mode: "sign-in" | "sign-up";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasPendingGuestDraft, setHasPendingGuestDraft] = useState(false);

  const isSignUp = mode === "sign-up";

  useEffect(() => {
    setHasPendingGuestDraft(loadGuestDraft() !== null);
  }, []);

  async function migrateGuestDraftIfPresent(): Promise<boolean> {
    const draft = loadGuestDraft();
    if (!draft) return false;
    try {
      const response = await fetch("/api/v1/master-cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: 0,
          document: draft.document,
          templateId: draft.templateId,
          styleOverrides: draft.styleOverrides ?? null,
          mode: isSignUp ? "replace" : "merge",
        }),
      });
      if (response.ok) {
        clearGuestDraft();
        return true;
      }
    } catch {
      // Non-fatal: user can still proceed to dashboard if migration fails
    }
    return false;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const result = isSignUp
        ? await signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
          })
        : await signIn.email({
            email: email.trim(),
            password,
          });

      if (result.error) {
        setErrorMessage(result.error.message ?? "Authentication failed.");
        return;
      }

      const migrated = await migrateGuestDraftIfPresent();
      if (migrated) {
        router.push("/master-cv");
      } else if (isSignUp) {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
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
          <CardTitle className="text-2xl">
            {isSignUp ? "Create your EasyCV account" : "Sign in to EasyCV"}
          </CardTitle>
          <CardDescription>
            {isSignUp
              ? "Build your Master CV once and tailor recruiter-ready resumes for every role."
              : "Enter your email and password to open your resume workspace."}
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {hasPendingGuestDraft ? (
              <div
                data-testid="guest-draft-migration-notice"
                className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground"
              >
                Your browser draft will be imported into your Master CV right
                after you {isSignUp ? "create your account" : "sign in"}.
              </div>
            ) : null}
            {isSignUp ? (
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isSignUp ? (
                  <Link
                    href="/forgot-password"
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    Forgot password?
                  </Link>
                ) : null}
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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
              {submitting
                ? isSignUp
                  ? "Creating account..."
                  : "Signing in..."
                : isSignUp
                  ? "Create account"
                  : "Sign in"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              {isSignUp ? (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/sign-in"
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  New to EasyCV?{" "}
                  <Link
                    href="/sign-up"
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
