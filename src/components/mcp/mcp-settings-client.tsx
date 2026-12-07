"use client";

import { useMemo, useState } from "react";
import { Check, Copy, KeyRound, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDisplayDateTime } from "@/lib/format-date";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MCP_SCOPES, type McpScope } from "@/lib/mcp/scopes";
import {
  MCP_TOKEN_PLACEHOLDER,
  buildMcpClientSnippets,
} from "@/lib/mcp/snippets";
import type { McpAuditListItem, McpTokenListItem } from "@/lib/mcp/queries";

const SCOPE_DESCRIPTIONS: Record<McpScope, string> = {
  "master:read": "Read Master CV facts and entry IDs",
  "master:write": "Merge or replace Master CV entries",
  "versions:read": "List and inspect saved CV versions",
  "versions:write": "Create and update tailored CV versions",
  "cover_letters:read": "Read saved cover letters",
  "cover_letters:write": "Create tailored cover letters",
  "jobs:read": "List tracked job applications",
  "jobs:write": "Create and update tracked jobs",
  "pdf:read": "Render and download ATS-ready PDFs",
};

const SCOPE_PRESETS: ReadonlyArray<{
  label: string;
  scopes: readonly McpScope[];
}> = [
  {
    label: "Tailor CVs (Recommended)",
    scopes: ["master:read", "versions:read", "versions:write", "pdf:read"],
  },
  {
    label: "Read-only",
    scopes: ["master:read", "versions:read", "cover_letters:read", "jobs:read"],
  },
  {
    label: "Full v1 access",
    scopes: MCP_SCOPES,
  },
];

export interface McpSettingsClientProps {
  appUrl: string;
  initialTokens: McpTokenListItem[];
  initialLogs: McpAuditListItem[];
}

export function McpSettingsClient({
  appUrl,
  initialTokens,
  initialLogs,
}: McpSettingsClientProps) {
  const [tokens, setTokens] = useState<McpTokenListItem[]>(initialTokens);
  const [logs, setLogs] = useState<McpAuditListItem[]>(initialLogs);

  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<McpScope[]>([
    "master:read",
    "versions:read",
    "versions:write",
    "pdf:read",
  ]);
  const [expiresInDays, setExpiresInDays] = useState<string>("90");
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [refreshingLogs, setRefreshingLogs] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [createdTokenOnce, setCreatedTokenOnce] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeSnippetId, setActiveSnippetId] = useState<string>("zcode-http");

  const snippets = useMemo(
    () =>
      buildMcpClientSnippets(
        appUrl,
        createdTokenOnce ?? MCP_TOKEN_PLACEHOLDER,
      ),
    [appUrl, createdTokenOnce],
  );

  const activeSnippet =
    snippets.find((item) => item.id === activeSnippetId) ?? snippets[0];

  function toggleScope(scope: McpScope) {
    setSelectedScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((item) => item !== scope)
        : [...prev, scope],
    );
  }

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      toast.success("Copied to clipboard");
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 2000);
    } catch {
      setErrorMessage("Could not access clipboard; copy the text manually.");
    }
  }

  async function handleCreateToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("Enter a descriptive token name (e.g. ZCode Laptop).");
      return;
    }
    if (selectedScopes.length === 0) {
      setErrorMessage("Select at least one scope for the token.");
      return;
    }

    setCreating(true);
    try {
      const payload: {
        name: string;
        scopes: McpScope[];
        expiresInDays?: number;
      } = {
        name: name.trim(),
        scopes: selectedScopes,
      };
      if (expiresInDays !== "never") {
        payload.expiresInDays = Number(expiresInDays);
      }

      const response = await fetch("/api/mcp-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        token?: string;
        record?: McpTokenListItem;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.token || !data.record) {
        setErrorMessage(
          data.message ?? data.error ?? "Failed to create MCP token.",
        );
        return;
      }

      setCreatedTokenOnce(data.token);
      setTokens((prev) => [
        {
          ...data.record!,
          lastUsedAt: null,
          revokedAt: null,
        },
        ...prev,
      ]);
      setName("");
      toast.success("MCP token created");
    } catch {
      setErrorMessage("Network error while creating token.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevokeToken(tokenId: string) {
    setErrorMessage(null);
    setRevokingId(tokenId);
    try {
      const response = await fetch(
        `/api/mcp-tokens?id=${encodeURIComponent(tokenId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMessage(data.error ?? "Could not revoke token.");
        return;
      }
      const revokedIso = new Date().toISOString();
      setTokens((prev) =>
        prev.map((item) =>
          item.id === tokenId ? { ...item, revokedAt: revokedIso } : item,
        ),
      );
      toast.success("MCP token revoked");
    } catch {
      setErrorMessage("Network error while revoking token.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRefreshLogs() {
    setRefreshingLogs(true);
    try {
      const response = await fetch("/api/mcp-audit");
      if (response.ok) {
        const data = (await response.json()) as { logs: McpAuditListItem[] };
        setLogs(data.logs);
      }
    } finally {
      setRefreshingLogs(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Create Token Card */}
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-4 w-4" />
            Create MCP Access Token
          </CardTitle>
          <CardDescription>
            Connect your own AI client to EasyCV via{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              POST {appUrl.replace(/\/+$/, "")}/mcp
            </code>
            . Tokens are stored only as SHA-256 hashes and shown once.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          ) : null}

          {createdTokenOnce ? (
            <div
              data-testid="mcp-created-token-banner"
              className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Copy your new token now — it will not be shown again
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText("new-token", createdTokenOnce)}
                >
                  {copiedId === "new-token" ? (
                    <>
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copy token
                    </>
                  )}
                </Button>
              </div>
              <pre className="overflow-x-auto rounded border border-amber-200 bg-white px-3 py-2 font-mono text-xs select-all">
                {createdTokenOnce}
              </pre>
              <p className="text-xs text-amber-900">
                The client snippets below are temporarily pre-filled with this
                token for easy setup.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleCreateToken} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="mcp-token-name">Token name</Label>
                <Input
                  id="mcp-token-name"
                  placeholder="e.g. ZCode Workstation or Claude Desktop"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mcp-token-expiry">Expiration</Label>
                <Select value={expiresInDays} onValueChange={setExpiresInDays}>
                  <SelectTrigger
                    id="mcp-token-expiry"
                    aria-label="Expiration"
                    className="h-9 w-full rounded-xl bg-white text-sm"
                  >
                    <SelectValue placeholder="Choose expiration" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                    <SelectItem value="365">1 year</SelectItem>
                    <SelectItem value="never">No expiration</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Scopes</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SCOPE_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-xl text-xs"
                      onClick={() => setSelectedScopes([...preset.scopes])}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {MCP_SCOPES.map((scope) => {
                  const checked = selectedScopes.includes(scope);
                  return (
                    <label
                      key={scope}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-xs transition-colors ${
                        checked
                          ? "border-indigo-600/60 bg-indigo-50/45"
                          : "border-border/80 bg-white hover:bg-muted/40"
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleScope(scope)}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block font-mono font-medium text-foreground">
                          {scope}
                        </span>
                        <span className="text-muted-foreground">
                          {SCOPE_DESCRIPTIONS[scope]}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" className="rounded-xl" disabled={creating}>
                {creating ? "Creating token..." : "Generate token"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Active & Revoked Tokens Card */}
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-lg">Your MCP Tokens</CardTitle>
          <CardDescription>
            Each token exposes only the tools permitted by its granted scopes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tokens.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No MCP tokens created yet. Generate one above to connect ZCode,
              Claude Desktop, or Cursor.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Prefix</th>
                    <th className="pb-2 pr-4 font-medium">Scopes</th>
                    <th className="pb-2 pr-4 font-medium">Last Used</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {tokens.map((item) => {
                    const isRevoked = Boolean(item.revokedAt);
                    const isExpired =
                      !isRevoked &&
                      Boolean(
                        item.expiresAt &&
                          new Date(item.expiresAt).getTime() <= Date.now(),
                      );
                    return (
                      <tr key={item.id} data-token-id={item.id}>
                        <td className="py-3 pr-4 font-medium">{item.name}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                          {item.tokenPrefix}...
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {item.scopes.map((scope) => (
                              <span
                                key={scope}
                                className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]"
                              >
                                {scope}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {item.lastUsedAt
                            ? formatDisplayDateTime(item.lastUsedAt)
                            : "Never"}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          {isRevoked ? (
                            <Badge variant="secondary" className="text-[11px]">
                              Revoked
                            </Badge>
                          ) : isExpired ? (
                            <Badge className="bg-amber-100 text-amber-800 text-[11px] hover:bg-amber-100">
                              Expired
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800 text-[11px] hover:bg-emerald-100">
                              Active
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {!isRevoked ? (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="rounded-xl"
                                  disabled={revokingId === item.id}
                                >
                                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                  {revokingId === item.id
                                    ? "Revoking..."
                                    : "Revoke"}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Revoke MCP token?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Any AI client using{" "}
                                    <strong>{item.name}</strong> (
                                    <code className="font-mono">
                                      {item.tokenPrefix}...
                                    </code>
                                    ) will immediately lose access to EasyCV.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="rounded-xl">
                                    Cancel
                                  </AlertDialogCancel>
                                  <AlertDialogAction
                                    variant="destructive"
                                    className="rounded-xl"
                                    onClick={() => void handleRevokeToken(item.id)}
                                  >
                                    Revoke token
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Client Snippets Card */}
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-lg">Client Setup Snippets</CardTitle>
          <CardDescription>
            Paste one of these configurations into your AI client. Tokens always
            travel in the Authorization header or environment variable, never in
            URLs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {snippets.map((snippet) => (
              <Button
                key={snippet.id}
                type="button"
                size="sm"
                variant={
                  activeSnippet?.id === snippet.id ? "default" : "outline"
                }
                onClick={() => setActiveSnippetId(snippet.id)}
              >
                {snippet.label}
              </Button>
            ))}
          </div>

          {activeSnippet ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {activeSnippet.description}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(activeSnippet.id, activeSnippet.code)}
                >
                  {copiedId === activeSnippet.id ? (
                    <>
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copy snippet
                    </>
                  )}
                </Button>
              </div>
              <pre className="overflow-x-auto rounded-md border bg-slate-950 p-4 font-mono text-xs text-slate-100">
                {activeSnippet.code}
              </pre>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Audit Log Card */}
      <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert className="h-4 w-4" />
              MCP Audit Log
            </CardTitle>
            <CardDescription>
              Every MCP tool invocation against your account is recorded below.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={refreshingLogs}
            onClick={handleRefreshLogs}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${refreshingLogs ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No MCP tool calls logged yet. Once an AI client calls a tool with
              your token, each call appears here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-4 font-medium">Time</th>
                    <th className="pb-2 pr-4 font-medium">Tool</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 pr-4 font-medium">Duration</th>
                    <th className="pb-2 font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {logs.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">
                        {formatDisplayDateTime(row.createdAt)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs font-medium">
                        {row.toolName}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            row.status === "ok"
                              ? "bg-emerald-100 text-emerald-800"
                              : row.status === "denied"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-800"
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">
                        {row.durationMs !== null ? `${row.durationMs} ms` : "—"}
                      </td>
                      <td className="max-w-md truncate py-2.5 text-xs text-muted-foreground">
                        {row.summary ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
