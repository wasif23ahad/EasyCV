import Link from "next/link";
import { CvThreePaneEditor } from "@/components/editor/cv-three-pane-editor";
import { EasyCvBrandMark } from "@/components/shell/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function TryEditorPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/70 bg-white/85 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight"
            >
              <EasyCvBrandMark className="size-8 rounded-lg" />
              <span>EasyCV</span>
            </Link>
            <Badge variant="secondary" className="rounded-full text-xs">
              Guest Mode
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="rounded-xl" asChild>
              <Link href="/sign-in?from=guest">Sign in</Link>
            </Button>
            <Button size="sm" className="rounded-xl" asChild>
              <Link href="/sign-up?from=guest">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-5">
        <CvThreePaneEditor mode="guest" />
      </main>
    </div>
  );
}
