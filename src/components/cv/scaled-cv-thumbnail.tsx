"use client";

import { useEffect, useRef, useState } from "react";
import { CvDocumentRenderer } from "@/components/cv/cv-document-renderer";
import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { cn } from "@/lib/utils";

const A4_WIDTH_PX = 793.7;
const LETTER_WIDTH_PX = 816;

export interface ScaledCvThumbnailProps {
  document: CvDocument;
  templateId?: string | null;
  styleOverrides?: CvStyleOverrides | null;
  className?: string;
  showBottomFade?: boolean;
  /** Optional explicit initial scale hint before ResizeObserver measures the card. */
  initialScale?: number;
}

/**
 * Non-interactive, ResizeObserver-scaled live CV sheet thumbnail.
 * Pure UI helper shared across Dashboard cards, Public /templates gallery,
 * Guided /onboarding suggestions, and Landing showcase strips.
 */
export function ScaledCvThumbnail({
  document,
  templateId,
  styleOverrides,
  className,
  showBottomFade = true,
  initialScale = 0.33,
}: ScaledCvThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageSize =
    styleOverrides?.pageSize ??
    getTemplateOrDefault(templateId).defaultStyle.pageSize;
  const sheetWidthPx = pageSize === "Letter" ? LETTER_WIDTH_PX : A4_WIDTH_PX;
  const aspectClass =
    pageSize === "Letter" ? "aspect-[8.5/11]" : "aspect-[210/297]";
  const [scale, setScale] = useState<number>(initialScale);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / sheetWidthPx);
      }
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [sheetWidthPx]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "relative w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/[0.07]",
        aspectClass,
        className,
      )}
    >
      <div
        className="pointer-events-none absolute top-0 left-0 origin-top-left select-none"
        style={{
          width: `${sheetWidthPx}px`,
          transform: `scale(${scale})`,
        }}
      >
        <CvDocumentRenderer
          document={document}
          templateId={templateId}
          styleOverrides={styleOverrides}
          mode="sheet"
        />
      </div>
      {showBottomFade ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white/90 to-transparent" />
      ) : null}
    </div>
  );
}
