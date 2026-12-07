"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NewCoverLetterButton({
  variant = "button",
  className,
}: {
  variant?: "button" | "tile";
  className?: string;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/cover-letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Cover Letter (${new Date().toISOString().slice(0, 10)})`,
        }),
      });
      const data = (await response.json()) as {
        coverLetter?: { id: string };
        error?: string;
      };
      if (!response.ok || !data.coverLetter?.id) {
        setError(data.error ?? "Could not create cover letter.");
        return;
      }
      router.push(`/cover-letters/${data.coverLetter.id}`);
      router.refresh();
    } catch {
      setError("Network error creating cover letter.");
    } finally {
      setCreating(false);
    }
  }

  if (variant === "tile") {
    return (
      <div className={cn("flex flex-col gap-2", className)}>
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating}
          className="group flex min-h-[220px] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-foreground/20 bg-white/40 px-6 py-8 text-center transition-all hover:border-foreground/40 hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-white text-muted-foreground shadow-xs ring-1 ring-black/5 transition-transform group-hover:scale-105 group-hover:text-foreground">
            {creating ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Plus className="size-5" />
            )}
          </span>
          <span className="text-[15px] font-semibold text-foreground/85 group-hover:text-foreground">
            {creating ? "Creating..." : "New cover letter"}
          </span>
          <span className="max-w-[200px] text-xs leading-relaxed text-muted-foreground">
            Prefilled from your Master CV and styled with your resume template.
          </span>
        </button>
        {error ? (
          <span className="text-center text-xs text-destructive">{error}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        onClick={handleCreate}
        disabled={creating}
        className={className}
      >
        <FilePlus2 className="mr-2 h-4 w-4" />
        {creating ? "Creating..." : "New cover letter"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}

export function DeleteCoverLetterButton({
  coverLetterId,
}: {
  coverLetterId: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/v1/cover-letters/${encodeURIComponent(coverLetterId)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        toast.success("Cover letter deleted");
        router.refresh();
      } else {
        toast.error("Could not delete cover letter.");
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
          disabled={deleting}
          aria-label="Delete cover letter"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete cover letter?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes this cover letter and unlinks it from any
            tracked jobs.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="rounded-xl"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? "Deleting..." : "Delete cover letter"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
