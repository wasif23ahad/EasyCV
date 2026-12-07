import Link from "next/link";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function VerifyEmailPage() {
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
          <CardTitle className="text-2xl">Email verification</CardTitle>
          <CardDescription>
            Check your inbox for a verification link from EasyCV, or open your
            account settings to resend one.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button asChild>
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
