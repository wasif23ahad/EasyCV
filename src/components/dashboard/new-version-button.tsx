"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NewVersionFromMasterButton() {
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

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button type="button" onClick={handleCreate} disabled={creating}>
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
