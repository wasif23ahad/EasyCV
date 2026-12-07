"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CvDocument,
  CvSection,
  CvStyleOverrides,
} from "@/lib/cv/schema";
import type { TemplateDefaultStyle } from "@/lib/cv/templates";
import {
  buildCvCssVariables,
  getTwoColumnGridTemplate,
  mmToPx,
  resolveCvRenderContext,
} from "./cv-theme";
import {
  CvHeader,
  CvSectionHeading,
  renderVisibleSectionEntries,
} from "./section-blocks";

interface AtomicBlock {
  key: string;
  gapBeforePx: number;
  forcePageBreakBefore?: boolean;
  node: ReactNode;
}

function ScaledPreviewPageFrame({
  widthPx,
  minHeightPx,
  scale,
  children,
}: {
  widthPx: number;
  minHeightPx: number;
  scale: number;
  children: ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeightPx, setMeasuredHeightPx] = useState<number>(minHeightPx);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const syncHeight = () => {
      const nextHeight = Math.max(minHeightPx, el.offsetHeight || minHeightPx);
      setMeasuredHeightPx((prev) =>
        Math.abs(prev - nextHeight) > 0.5 ? nextHeight : prev,
      );
    };

    syncHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [minHeightPx]);

  const effectiveHeightPx = Math.max(minHeightPx, measuredHeightPx);
  const outerWidth = Math.round(widthPx * scale);
  const outerHeight = Math.round(effectiveHeightPx * scale);

  return (
    <div
      className="relative mx-auto shrink-0"
      style={{
        width: `${outerWidth}px`,
        height: `${outerHeight}px`,
      }}
    >
      <div
        ref={innerRef}
        style={
          scale !== 1
            ? {
                width: `${widthPx}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }
            : { width: `${widthPx}px` }
        }
      >
        {children}
      </div>
    </div>
  );
}

function buildSectionAtomicBlocks(
  sections: readonly CvSection[],
  style: TemplateDefaultStyle,
): AtomicBlock[] {
  const blocks: AtomicBlock[] = [];

  const sectionGapPx = mmToPx(style.sectionSpacingMm ?? 4.2);

  for (const section of sections) {
    if (section.visible === false) continue;
    const entries = renderVisibleSectionEntries(section, style);
    if (entries.length === 0) continue;
    const isCompactList =
      style.entryStyle === "academic" && section.type === "skills";

    const [first, ...rest] = entries;
    if (first) {
      blocks.push({
        key: `sec-${section.id}-first-${first.id}`,
        gapBeforePx: sectionGapPx,
        forcePageBreakBefore: section.pageBreakBefore === true,
        node: (
          <div className="cv-heading-first-entry break-inside-avoid">
            <CvSectionHeading
              title={section.title}
              sectionType={section.type}
              style={style}
            />
            {first.node}
          </div>
        ),
      });
    }

    for (const item of rest) {
      blocks.push({
        key: `sec-${section.id}-entry-${item.id}`,
        gapBeforePx: isCompactList ? 6 : 10,
        node: item.node,
      });
    }
  }

  return blocks;
}

export function paginateBlocksByHeight(
  blocks: readonly AtomicBlock[],
  heightsByKey: ReadonlyMap<string, number>,
  availableHeightPx: number,
): AtomicBlock[][] {
  if (blocks.length === 0) return [[]];
  const pages: AtomicBlock[][] = [];
  let currentPage: AtomicBlock[] = [];
  let usedPx = 0;

  for (const block of blocks) {
    const blockHeight = heightsByKey.get(block.key) ?? 48;
    const gap = currentPage.length === 0 ? 0 : block.gapBeforePx;

    if (
      currentPage.length > 0 &&
      (block.forcePageBreakBefore || usedPx + gap + blockHeight > availableHeightPx)
    ) {
      pages.push(currentPage);
      currentPage = [block];
      usedPx = blockHeight;
    } else {
      currentPage.push(block);
      usedPx += gap + blockHeight;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[]];
}

export interface CvPaginatedPreviewProps {
  document: CvDocument;
  templateId?: string | null;
  styleOverrides?: CvStyleOverrides | null;
  scale?: number;
  onViewFinalPdf?: () => void;
  onBeforeViewFinalPdf?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  finalPdfHref?: string;
}

export function CvPaginatedPreview({
  document,
  templateId,
  styleOverrides,
  scale = 1,
  onViewFinalPdf,
  onBeforeViewFinalPdf,
  finalPdfHref,
}: CvPaginatedPreviewProps) {
  const { preset, style, dimensions, mainSections, secondarySections } =
    useMemo(
      () => resolveCvRenderContext(document, templateId, styleOverrides),
      [document, templateId, styleOverrides],
    );

  const cssVars = useMemo(() => buildCvCssVariables(style), [style]);

  const headerBlock: AtomicBlock = useMemo(
    () => ({
      key: "cv-header-block",
      gapBeforePx: 0,
      node: (
        <CvHeader
          basics={document.basics}
          style={style}
          compact={
            preset.layout === "sidebar-left" || preset.layout === "sidebar-right"
          }
        />
      ),
    }),
    [document.basics, preset.layout, style],
  );

  const mainSectionBlocks = useMemo(
    () => buildSectionAtomicBlocks(mainSections, style),
    [mainSections, style],
  );

  const secondarySectionBlocks = useMemo(
    () => buildSectionAtomicBlocks(secondarySections, style),
    [secondarySections, style],
  );

  const measureRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeights, setMeasuredHeights] = useState<Map<string, number>>(
    () => new Map(),
  );

  const measureBlocks = useCallback(() => {
    const root = measureRef.current;
    if (!root) return;
    const elements = root.querySelectorAll<HTMLElement>("[data-measure-key]");
    const next = new Map<string, number>();
    elements.forEach((el) => {
      const key = el.dataset.measureKey;
      if (key) {
        next.set(key, el.getBoundingClientRect().height);
      }
    });
    setMeasuredHeights(next);
  }, []);

  useEffect(() => {
    measureBlocks();
    let cancelled = false;
    if (typeof window !== "undefined" && "fonts" in window.document) {
      void window.document.fonts.ready.then(() => {
        if (!cancelled) measureBlocks();
      });
    }

    const root = measureRef.current;
    if (!root || typeof ResizeObserver === "undefined") {
      return () => {
        cancelled = true;
      };
    }

    const observer = new ResizeObserver(() => {
      measureBlocks();
    });
    observer.observe(root);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [measureBlocks, mainSectionBlocks, secondarySectionBlocks, headerBlock]);

  const contentHeightPx = Math.max(
    240,
    dimensions.heightPx - mmToPx(style.marginVerticalMm * 2),
  );

  const pages = useMemo(() => {
    if (preset.layout === "classic") {
      const stream = [headerBlock, ...mainSectionBlocks];
      const pagedMain = paginateBlocksByHeight(
        stream,
        measuredHeights,
        contentHeightPx,
      );
      return pagedMain.map((main) => ({
        header: null as AtomicBlock | null,
        main,
        secondary: [] as AtomicBlock[],
      }));
    }

    if (preset.layout === "header-two-column") {
      const headerHeight = measuredHeights.get(headerBlock.key) ?? 72;
      const firstPageAvailable = Math.max(
        160,
        contentHeightPx - headerHeight - 16,
      );

      // Paginate first page with reduced budget under full-width header, subsequent pages with full budget
      const paginateSplit = (blocks: readonly AtomicBlock[]) => {
        if (blocks.length === 0) return [[]] as AtomicBlock[][];
        const firstPass = paginateBlocksByHeight(
          blocks,
          measuredHeights,
          firstPageAvailable,
        );
        const [pageOne = [], ...remainingGroups] = firstPass;
        const remaining = remainingGroups.flat();
        if (remaining.length === 0) return [pageOne];
        return [
          pageOne,
          ...paginateBlocksByHeight(
            remaining,
            measuredHeights,
            contentHeightPx,
          ),
        ];
      };

      const mainPages = paginateSplit(mainSectionBlocks);
      const secondaryPages = paginateSplit(secondarySectionBlocks);
      const count = Math.max(mainPages.length, secondaryPages.length, 1);

      return Array.from({ length: count }, (_, idx) => ({
        header: idx === 0 ? headerBlock : null,
        main: mainPages[idx] ?? [],
        secondary: secondaryPages[idx] ?? [],
      }));
    }

    // sidebar-left / sidebar-right
    const mainStream = [headerBlock, ...mainSectionBlocks];
    const mainPages = paginateBlocksByHeight(
      mainStream,
      measuredHeights,
      contentHeightPx,
    );
    const secondaryPages = paginateBlocksByHeight(
      secondarySectionBlocks,
      measuredHeights,
      Math.max(160, contentHeightPx - 28),
    );
    const count = Math.max(mainPages.length, secondaryPages.length, 1);

    return Array.from({ length: count }, (_, idx) => ({
      header: null as AtomicBlock | null,
      main: mainPages[idx] ?? [],
      secondary: secondaryPages[idx] ?? [],
    }));
  }, [
    preset.layout,
    headerBlock,
    mainSectionBlocks,
    secondarySectionBlocks,
    measuredHeights,
    contentHeightPx,
  ]);

  const renderBlockStack = (blocks: readonly AtomicBlock[]) => (
    <div>
      {blocks.map((block, idx) => (
        <div
          key={block.key}
          style={{ marginTop: idx === 0 ? 0 : `${block.gapBeforePx}px` }}
        >
          {block.node}
        </div>
      ))}
    </div>
  );

  return (
    <div className="cv-paginated-preview flex w-full flex-col gap-5">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-2 text-xs text-slate-600">
        <span>
          {style.pageSize} · {pages.length}{" "}
          {pages.length === 1 ? "page" : "pages"} · {preset.name}
          {preset.atsCompatibility === "modern-only" ? " (Modern ATS only)" : ""}
        </span>
        {finalPdfHref ? (
          <a
            href={finalPdfHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onBeforeViewFinalPdf}
            className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-800 shadow-2xs hover:bg-slate-50"
          >
            View final PDF
          </a>
        ) : onViewFinalPdf ? (
          <button
            type="button"
            onClick={onViewFinalPdf}
            className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-800 shadow-2xs hover:bg-slate-50"
          >
            View final PDF
          </button>
        ) : null}
      </div>

      {/* Off-screen measurement stage matching exact column geometry */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 -left-[9999px] opacity-0"
        style={{
          ...cssVars,
          width: `${dimensions.widthPx}px`,
          padding: `${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm`,
        }}
      >
        {preset.layout === "classic" ? (
          <div>
            {[headerBlock, ...mainSectionBlocks].map((b) => (
              <div key={b.key} data-measure-key={b.key}>
                {b.node}
              </div>
            ))}
          </div>
        ) : null}

        {preset.layout === "header-two-column" ? (
          <div>
            <div data-measure-key={headerBlock.key}>{headerBlock.node}</div>
            <div
              className="grid gap-6"
              style={{
                gridTemplateColumns: getTwoColumnGridTemplate(
                  preset.layout,
                  style,
                ),
              }}
            >
              <div>
                {mainSectionBlocks.map((b) => (
                  <div key={b.key} data-measure-key={b.key}>
                    {b.node}
                  </div>
                ))}
              </div>
              <div>
                {secondarySectionBlocks.map((b) => (
                  <div key={b.key} data-measure-key={b.key}>
                    {b.node}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {preset.layout === "sidebar-left" || preset.layout === "sidebar-right" ? (
          <div
            className="grid gap-6"
            style={{
              gridTemplateColumns: getTwoColumnGridTemplate(
                preset.layout,
                style,
              ),
            }}
          >
            <div
              className={
                preset.layout === "sidebar-left"
                  ? "col-start-2 row-start-1"
                  : ""
              }
            >
              {[headerBlock, ...mainSectionBlocks].map((b) => (
                <div key={b.key} data-measure-key={b.key}>
                  {b.node}
                </div>
              ))}
            </div>
            <div
              className={
                preset.layout === "sidebar-left"
                  ? "col-start-1 row-start-1 p-3.5"
                  : "p-3.5"
              }
            >
              {secondarySectionBlocks.map((b) => (
                <div key={b.key} data-measure-key={b.key}>
                  {b.node}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Visible discrete page frames with exact scaled layout dimensions */}
      <div className="flex w-full flex-col gap-5 overflow-x-auto pb-2">
        {pages.map((page, pageIndex) => (
          <ScaledPreviewPageFrame
            key={pageIndex}
            widthPx={dimensions.widthPx}
            minHeightPx={dimensions.heightPx}
            scale={scale}
          >
            <div
              data-cv-preview-page={pageIndex + 1}
              className="relative flex flex-col justify-between border border-slate-200 bg-white shadow-md"
              style={{
                ...cssVars,
                width: `${dimensions.widthPx}px`,
                minHeight: `${dimensions.heightPx}px`,
                padding: `${style.marginVerticalMm}mm ${style.marginHorizontalMm}mm`,
              }}
            >
            <div className="flex-1">
              {preset.layout === "classic"
                ? renderBlockStack(page.main)
                : null}

              {preset.layout === "header-two-column" ? (
                <div className="space-y-4">
                  {page.header ? page.header.node : null}
                  <div
                    className="grid gap-6"
                    style={{
                      gridTemplateColumns: getTwoColumnGridTemplate(
                        preset.layout,
                        style,
                      ),
                    }}
                  >
                    <div>{renderBlockStack(page.main)}</div>
                    <aside>{renderBlockStack(page.secondary)}</aside>
                  </div>
                </div>
              ) : null}

              {preset.layout === "sidebar-left" ? (
                <div
                  className="grid gap-6"
                  style={{
                    gridTemplateColumns: getTwoColumnGridTemplate(
                      preset.layout,
                      style,
                    ),
                  }}
                >
                  <div className="col-start-2 row-start-1">
                    {renderBlockStack(page.main)}
                  </div>
                  {page.secondary.length > 0 ? (
                    <aside
                      className="col-start-1 row-start-1 rounded-md p-3.5"
                      style={{ backgroundColor: "var(--cv-secondary-bg)" }}
                    >
                      {renderBlockStack(page.secondary)}
                    </aside>
                  ) : null}
                </div>
              ) : null}

              {preset.layout === "sidebar-right" ? (
                <div
                  className="grid gap-6"
                  style={{
                    gridTemplateColumns: getTwoColumnGridTemplate(
                      preset.layout,
                      style,
                    ),
                  }}
                >
                  <div>{renderBlockStack(page.main)}</div>
                  {page.secondary.length > 0 ? (
                    <aside
                      className="rounded-md p-3.5"
                      style={{ backgroundColor: "var(--cv-secondary-bg)" }}
                    >
                      {renderBlockStack(page.secondary)}
                    </aside>
                  ) : null}
                </div>
              ) : null}
            </div>

            {(() => {
              const footerLeft = [
                style.footerShowName ? document.basics.fullName : "",
                style.footerShowEmail ? document.basics.email : "",
                style.footerCustomText ?? "",
              ]
                .filter(Boolean)
                .join(" · ");
              const hasFooter = style.showPageNumbers || footerLeft.length > 0;
              if (!hasFooter) return null;

              const pageText =
                style.entryStyle === "academic"
                  ? `${pageIndex + 1} / ${pages.length}`
                  : `Page ${pageIndex + 1} of ${pages.length}`;

              if (!footerLeft && style.showPageNumbers) {
                return (
                  <footer
                    className={
                      style.entryStyle === "academic"
                        ? "mt-4 pt-2 text-center text-slate-500"
                        : "mt-4 pt-2 text-right text-slate-400"
                    }
                    style={{ fontSize: "0.82em" }}
                  >
                    {pageText}
                  </footer>
                );
              }

              return (
                <footer
                  className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-2 text-slate-500"
                  style={{ fontSize: "0.82em" }}
                >
                  <span className="truncate">{footerLeft}</span>
                  {style.showPageNumbers ? (
                    <span className="shrink-0">{pageText}</span>
                  ) : null}
                </footer>
              );
            })()}
            </div>
          </ScaledPreviewPageFrame>
        ))}
      </div>
    </div>
  );
}
