"use client";
import { useEffect, useLayoutEffect } from "react";
import { useRouter } from "next/navigation";

let activePopGuard: ((event: PopStateEvent) => void) | undefined;

/** Install before App Router's passive popstate listener on the first page. */
export function DraftNavigationGuard() {
  useLayoutEffect(() => {
    const pop = (event: PopStateEvent) => activePopGuard?.(event);
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  return null;
}

/** Covers workspace navigation outside the editor's own toolbar as well. */
export function useDraftNavigation(isDirty: () => boolean, save: () => Promise<boolean>) {
  const router = useRouter();
  useEffect(() => {
    const currentHref = location.href;
    const currentState: unknown = history.state;
    const pop = (event: PopStateEvent) => {
      if (!isDirty()) return;
      const destination = location.href;
      event.stopImmediatePropagation();
      // App Router has no cancellable back-navigation hook. Restore the current
      // history entry synchronously while the draft is saved or stays open.
      history.pushState(currentState, "", currentHref);
      void save().then((saved) => { if (saved) router.push(destination); });
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !isDirty()) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.download || anchor.target === "_blank") return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/") || (url.pathname === location.pathname && url.search === location.search)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      void save().then((saved) => { if (saved) router.push(`${url.pathname}${url.search}${url.hash}`); });
    };
    document.addEventListener("click", click, true);
    activePopGuard = pop;
    return () => {
      document.removeEventListener("click", click, true);
      if (activePopGuard === pop) activePopGuard = undefined;
    };
  }, [isDirty, save, router]);
}
