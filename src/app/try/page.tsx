import Link from "next/link";
import { CvThreePaneEditor } from "@/components/editor/cv-three-pane-editor";
import { Button } from "@/components/ui/button";

export default function TryEditorPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              EasyCV
            </Link>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Guest Mode
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" asChild>
              <Link href="/sign-in?from=guest">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/sign-up?from=guest">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        <CvThreePaneEditor mode="guest" />
      </main>
    </div>
  );
}
