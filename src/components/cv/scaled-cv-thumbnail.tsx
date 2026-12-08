"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CvDocumentRenderer } from "@/components/cv/cv-document-renderer";
import type { CvDocument, CvStyleOverrides } from "@/lib/cv/schema";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { createTemplateSampleDocument } from "@/lib/cv/template-sample";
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
  /** Only for fictional showcase samples; never use for saved CV documents. */
  fitSampleToPage?: boolean;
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
  fitSampleToPage = false,
}: ScaledCvThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageSize =
    styleOverrides?.pageSize ??
    getTemplateOrDefault(templateId).defaultStyle.pageSize;
  const sheetWidthPx = pageSize === "Letter" ? LETTER_WIDTH_PX : A4_WIDTH_PX;
  const aspectClass =
    pageSize === "Letter" ? "aspect-[8.5/11]" : "aspect-[210/297]";
  const [scale, setScale] = useState<number>(initialScale);
  const sampleDocument = useMemo(
    () => fitSampleToPage ? createTemplateSampleDocument(document, templateId) : document,
    [document, templateId, fitSampleToPage],
  );
  const [sampleReady, setSampleReady] = useState(false);
  const sheetHeightPx = pageSize === "Letter" ? 1056 : 1122.52;

  useEffect(() => {
    if (!fitSampleToPage) return;
    setSampleReady(false);
    let cancelled = false;
    const fit = async () => {
      await window.document.fonts.ready;
      if (cancelled) return;
      const sheet = containerRef.current?.querySelector<HTMLElement>(".cv-document-root");
      if (!sheet) return;
      // Measure the rendered sample at its native size. Keep readable type and
      // search the available range; all samples are curated before this step.
      let low = 9;
      let high = 11;
      for (let step = 0; step < 10; step++) {
        const fontSize = (low + high) / 2;
        sheet.style.setProperty("--cv-font-size", `${fontSize}pt`);
        const height = sheet.offsetHeight;
        if (height > sheetHeightPx + 1) high = fontSize;
        else low = fontSize;
      }
      if (!cancelled) {
        sheet.style.setProperty("--cv-font-size", `${Math.floor(low * 100) / 100}pt`);
        setSampleReady(true);
      }
    };
    void fit();
    return () => { cancelled = true; };
  }, [sampleDocument, fitSampleToPage, sheetHeightPx, styleOverrides?.bodyFont, styleOverrides?.headingFont, styleOverrides?.showPhoto, styleOverrides?.columnRatio]);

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
      data-sample-page={fitSampleToPage ? "true" : undefined}
      data-sample-ready={fitSampleToPage ? String(sampleReady) : undefined}
      className={cn(
        "relative w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/[0.07]",
        aspectClass,
        className,
      )}
    >
      <div
        className={cn("pointer-events-none absolute top-0 left-0 origin-top-left select-none", fitSampleToPage && "cv-sample-sheet")}
        style={{
          width: `${sheetWidthPx}px`,
          transform: `scale(${scale})`,
        }}
      >
        <CvDocumentRenderer
          document={sampleDocument}
          templateId={templateId}
          styleOverrides={fitSampleToPage ? {
            ...styleOverrides,
            baseFontSizePt: 10,
            lineHeight: 1.36,
            marginHorizontalMm: 14,
            marginVerticalMm: 14,
            sectionSpacingMm: 3.4,
            showPhoto: styleOverrides?.showPhoto ?? false,
          } : styleOverrides}
          mode="sheet"
        />
      </div>
      {showBottomFade ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white/90 to-transparent" />
      ) : null}
    </div>
  );
}
