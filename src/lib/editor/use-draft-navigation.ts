"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Covers workspace navigation outside the editor's own toolbar as well. */
export function useDraftNavigation(isDirty: () => boolean, save: () => Promise<boolean>) {
  const router = useRouter();
  useEffect(() => {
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
    return () => document.removeEventListener("click", click, true);
  }, [isDirty, save, router]);
}
