"use client";

import {
  createContext,
  useContext,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  FilePenLine,
  FileText,
  FileUp,
  KeyRound,
  Mail,
  PanelLeft,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface AppShellUser {
  name?: string | null;
  email: string;
}

const StudioDrawerContext = createContext<{
  openDrawer: () => void;
} | null>(null);

export function StudioNavTrigger({ className }: { className?: string }) {
  const ctx = useContext(StudioDrawerContext);
  if (!ctx) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Toggle workspace menu"
      onClick={ctx.openDrawer}
      className={cn(
        "size-9 rounded-xl border-border/80 bg-muted/40 hover:bg-muted",
        className,
      )}
    >
      <PanelLeft className="size-4 text-foreground/80" />
    </Button>
  );
}

const PRIMARY_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: FileText },
  { href: "/master-cv", label: "Master CV", icon: FilePenLine },
  { href: "/cover-letters", label: "Cover Letters", icon: Mail },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
] as const;

const TOOL_NAV_ITEMS = [
  { href: "/import", label: "Import", icon: FileUp },
  { href: "/settings/mcp", label: "MCP & Tokens", icon: KeyRound },
] as const;

function isStudioEditorRoute(pathname: string): boolean {
  if (pathname === "/master-cv") return true;
  if (pathname.startsWith("/versions/")) return true;
  if (/^\/cover-letters\/[^/]+/.test(pathname)) return true;
  return false;
}

function getInitials(name?: string | null, email?: string): string {
  const source = (name && name.trim()) || email || "U";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function EasyCvBrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-black/5",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="4" y="3" width="12" height="15" rx="2.5" fill="#1E1B3A" />
        <rect x="8" y="6" width="12" height="15" rx="2.5" fill="#E11D64" />
        <path
          d="M11 10.5H17M11 13.5H17M11 16.5H14.5"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: AppShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isStudio = isStudioEditorRoute(pathname);
  const initials = getInitials(user.name, user.email);
  const [studioDrawerOpen, setStudioDrawerOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard" || pathname.startsWith("/versions/");
    }
    if (href === "/cover-letters") {
      return (
        pathname === "/cover-letters" || pathname.startsWith("/cover-letters/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  if (isStudio) {
    return (
      <TooltipProvider delayDuration={150}>
        <StudioDrawerContext.Provider
          value={{ openDrawer: () => setStudioDrawerOpen(true) }}
        >
          <div className="min-h-screen bg-background">
            <Sheet open={studioDrawerOpen} onOpenChange={setStudioDrawerOpen}>
              <SheetContent
                side="left"
                className="flex w-[248px] flex-col border-r border-sidebar-border/80 bg-sidebar p-0"
              >
                <SheetHeader className="px-4 pt-6 pb-3 text-left">
                  <SheetTitle asChild>
                    <Link
                      href="/dashboard"
                      onClick={() => setStudioDrawerOpen(false)}
                      className="flex items-center gap-2.5"
                    >
                      <EasyCvBrandMark />
                      <span className="text-xl font-bold tracking-tight text-foreground">
                        EasyCV
                      </span>
                    </Link>
                  </SheetTitle>
                  <SheetDescription className="sr-only">
                    EasyCV workspace navigation
                  </SheetDescription>
                </SheetHeader>

                <nav
                  aria-label="Workspace navigation"
                  className="flex flex-1 flex-col gap-1 px-3 pt-2"
                >
                  {PRIMARY_NAV_ITEMS.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setStudioDrawerOpen(false)}
                        className={cn(
                          "flex h-10 items-center gap-2.5 rounded-xl px-3.5 text-[15px] font-medium transition-all",
                          active
                            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-black/[0.04]"
                            : "text-sidebar-foreground/85 hover:bg-white/55 hover:text-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  <Separator className="my-3 bg-sidebar-border/90" />

                  {TOOL_NAV_ITEMS.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setStudioDrawerOpen(false)}
                        className={cn(
                          "flex h-10 items-center gap-2.5 rounded-xl px-3.5 text-[15px] font-medium transition-all",
                          active
                            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-black/[0.04]"
                            : "text-sidebar-foreground/85 hover:bg-white/55 hover:text-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>

                <div className="mt-auto space-y-2 border-t border-sidebar-border/80 p-3 pb-4">
                  <Link
                    href="/settings/account"
                    onClick={() => setStudioDrawerOpen(false)}
                    className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium text-sidebar-foreground hover:bg-white/55"
                  >
                    <Avatar className="size-7 rounded-lg" aria-hidden="true">
                      <AvatarFallback className="rounded-lg bg-foreground/10 text-[11px] font-semibold text-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span>Account</span>
                  </Link>
                  <p className="truncate px-2.5 text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                  <SignOutButton
                    variant="ghost"
                    size="sm"
                    showIcon
                    className="w-full justify-start rounded-xl px-3 text-muted-foreground hover:bg-white/60 hover:text-foreground"
                  />
                </div>
              </SheetContent>
            </Sheet>

            <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-3 sm:px-5 sm:py-4">
              {children}
            </main>
          </div>
        </StudioDrawerContext.Provider>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <SidebarProvider
        defaultOpen={true}
        style={
          {
            "--sidebar-width": "14.75rem",
          } as CSSProperties
        }
      >
        <Sidebar
          collapsible="offcanvas"
          className="border-r border-sidebar-border/80 bg-sidebar"
        >
          <SidebarHeader className="px-4 pt-6 pb-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-xl px-1 py-0.5 transition-opacity hover:opacity-90"
            >
              <EasyCvBrandMark />
              <span className="text-xl font-bold tracking-tight text-foreground">
                EasyCV
              </span>
            </Link>
          </SidebarHeader>

          <SidebarContent className="px-3">
            <nav
              aria-label="Workspace navigation"
              className="flex flex-1 flex-col"
            >
              <SidebarGroup className="p-0">
                <SidebarGroupContent>
                  <SidebarMenu className="gap-1">
                    {PRIMARY_NAV_ITEMS.map((item) => {
                      const active = isActive(item.href);
                      const Icon = item.icon;
                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            asChild
                            isActive={active}
                            className={cn(
                              "h-10 rounded-xl px-3.5 text-[15px] font-medium transition-all",
                              active
                                ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-black/[0.04] hover:bg-sidebar-accent"
                                : "text-sidebar-foreground/85 hover:bg-white/55 hover:text-foreground",
                            )}
                          >
                            <Link href={item.href}>
                              <Icon
                                className={cn(
                                  "size-4 shrink-0",
                                  active
                                    ? "text-foreground"
                                    : "text-muted-foreground",
                                )}
                              />
                              <span>{item.label}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarSeparator className="mx-2 my-4 bg-sidebar-border/90" />

              <SidebarGroup className="p-0">
                <SidebarGroupContent>
                  <SidebarMenu className="gap-1">
                    {TOOL_NAV_ITEMS.map((item) => {
                      const active = isActive(item.href);
                      const Icon = item.icon;
                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            asChild
                            isActive={active}
                            className={cn(
                              "h-10 rounded-xl px-3.5 text-[15px] font-medium transition-all",
                              active
                                ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-black/[0.04] hover:bg-sidebar-accent"
                                : "text-sidebar-foreground/85 hover:bg-white/55 hover:text-foreground",
                            )}
                          >
                            <Link href={item.href}>
                              <Icon
                                className={cn(
                                  "size-4 shrink-0",
                                  active
                                    ? "text-foreground"
                                    : "text-muted-foreground",
                                )}
                              />
                              <span>{item.label}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </nav>
          </SidebarContent>

          <SidebarFooter className="gap-2 p-3 pb-4">
            <SidebarSeparator className="mx-1 mb-1 bg-sidebar-border/80" />
            <div className="space-y-1">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive("/settings/account")}
                    className={cn(
                      "h-10 rounded-xl px-2.5 transition-all",
                      isActive("/settings/account")
                        ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs"
                        : "text-sidebar-foreground hover:bg-white/55",
                    )}
                  >
                    <Link
                      href="/settings/account"
                      className="flex items-center gap-2.5"
                    >
                      <Avatar className="size-7 rounded-lg" aria-hidden="true">
                        <AvatarFallback className="rounded-lg bg-foreground/10 text-[11px] font-semibold text-foreground">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-sm font-medium">
                        Account
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
              <p className="truncate px-3 text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>

            <SignOutButton
              variant="ghost"
              size="sm"
              showIcon
              className="w-full justify-start rounded-xl px-3 text-muted-foreground hover:bg-white/60 hover:text-foreground"
            />
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-h-screen bg-background">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur-sm md:hidden">
            <div className="flex items-center gap-2.5">
              <SidebarTrigger className="rounded-lg" />
              <Link
                href="/dashboard"
                className="flex items-center gap-2 text-base font-bold tracking-tight"
              >
                <EasyCvBrandMark className="size-7 rounded-lg" />
                <span>EasyCV</span>
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-9 sm:py-9">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
