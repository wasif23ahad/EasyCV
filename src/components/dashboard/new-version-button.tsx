"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NewVersionFromMasterButton({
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
      const response = await fetch("/api/v1/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromMaster: true,
          title: `Tailored CV (${new Date().toISOString().slice(0, 10)})`,
        }),
      });
      const data = (await response.json()) as {
        version?: { id: string };
        error?: string;
      };
      if (!response.ok || !data.version?.id) {
        setError(data.error ?? "Could not create version.");
        return;
      }
      router.push(`/versions/${data.version.id}`);
      router.refresh();
    } catch {
      setError("Network error creating version.");
    } finally {
      setCreating(false);
    }
  }

  if (variant === "tile") {
    return (
      <div className={cn("flex h-full flex-col gap-3", className)}>
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating}
          aria-label="New version from Master CV"
          className="group flex min-h-[320px] w-full flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-secondary/40 px-6 py-10 text-center transition-colors hover:border-primary/60 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-white text-muted-foreground shadow-xs ring-1 ring-black/5 transition-transform group-hover:scale-105 group-hover:text-foreground">
            {creating ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Plus className="size-5" />
            )}
          </span>
          <span className="text-[15px] font-semibold text-foreground/80 group-hover:text-foreground">
            {creating ? "Creating version..." : "Create a tailored resume"}
          </span>
          <span className="max-w-[180px] text-xs leading-relaxed text-muted-foreground">
            Start with your Master CV. Focus it on your next role.
          </span>
        </button>
        {error ? (
          <p className="text-center text-xs text-destructive">{error}</p>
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
        <CopyPlus className="mr-2 h-4 w-4" />
        {creating ? "Creating..." : "New version from Master CV"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}

export function DeleteVersionButton({ versionId }: { versionId: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/v1/versions/${encodeURIComponent(versionId)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
      disabled={deleting}
      aria-label="Delete CV version"
      onClick={handleDelete}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  );
}
