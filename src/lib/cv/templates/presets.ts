import { SECTION_TYPES } from "../schema";
import type { CvTemplatePreset } from "./types";

export const DEFAULT_TEMPLATE_ID = "classic-clean" as const;

const TWO_COLUMN_MAIN_SECTIONS = [
  "summary",
  "experience",
  "projects",
  "publications",
  "volunteering",
  "custom",
] as const;

const TWO_COLUMN_SECONDARY_SECTIONS = [
  "skills",
  "education",
  "certifications",
  "languages",
  "awards",
] as const;

export const TEMPLATE_PRESETS: readonly CvTemplatePreset[] = [
  // -------------------------------------------------------------------------
  // 1–3: `classic` single-column presets (strict ATS compatibility)
  // -------------------------------------------------------------------------
  {
    id: "classic-clean",
    name: "Classic Clean",
    summary:
      "Crisp single-column layout with balanced spacing and subtle ruled section headings.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "inter",
      headingFont: "inter",
      baseFontSizePt: 10.5,
      lineHeight: 1.35,
      marginHorizontalMm: 16,
      marginVerticalMm: 15,
      accentColor: "#1e3a8a",
      headerAlignment: "left",
      headingStyle: "underline",
      showPageNumbers: false,
    },
  },
  {
    id: "classic-academic",
    name: "Academic Classic",
    summary:
      "Crisp centered serif header, dark full-width rules, right-stacked dates & locations, inline project tech stacks, and 1 / 2 page footers.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-serif-4",
      headingFont: "source-serif-4",
      baseFontSizePt: 10.5,
      lineHeight: 1.38,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#111111",
      headerAlignment: "center",
      headingStyle: "academic-rule",
      entryStyle: "academic",
      showPageNumbers: true,
    },
  },
  {
    id: "alder-serif",
    name: "Alder Serif",
    summary:
      "Traditional single-column serif typography suited for research, legal, policy, and executive roles.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-serif-4",
      headingFont: "source-serif-4",
      baseFontSizePt: 10.5,
      lineHeight: 1.4,
      marginHorizontalMm: 18,
      marginVerticalMm: 16,
      accentColor: "#1f2937",
      headerAlignment: "center",
      headingStyle: "uppercase-subtle",
      showPageNumbers: true,
    },
  },
  {
    id: "monolith-plex",
    name: "Monolith Plex",
    summary:
      "High-density monochrome engineering layout with clean typographic hierarchy and zero ornament.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "Letter",
      bodyFont: "ibm-plex-sans",
      headingFont: "ibm-plex-sans",
      baseFontSizePt: 10,
      lineHeight: 1.32,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#111827",
      headerAlignment: "left",
      headingStyle: "minimal",
      showPageNumbers: false,
    },
  },

  // -------------------------------------------------------------------------
  // 4–6: `header-two-column` presets (full-width header + asymmetric split)
  // -------------------------------------------------------------------------
  {
    id: "keystone-grid",
    name: "Keystone Grid",
    summary:
      "Full-width header over an asymmetric two-column body keeping experience prominent on the left.",
    layout: "header-two-column",
    atsCompatibility: "strict",
    atsNote:
      "DOM reading order emits main career sections before secondary skills/education columns.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "plus-jakarta-sans",
      headingFont: "plus-jakarta-sans",
      baseFontSizePt: 10,
      lineHeight: 1.35,
      marginHorizontalMm: 15,
      marginVerticalMm: 15,
      accentColor: "#2563eb",
      headerAlignment: "left",
      headingStyle: "accent-bar",
      showPageNumbers: false,
    },
  },
  {
    id: "verge-mono",
    name: "Verge Mono",
    summary:
      "Technical two-column layout pairing monospace section headings with clean sans body text.",
    layout: "header-two-column",
    atsCompatibility: "strict",
    atsNote:
      "DOM reading order emits main career sections before secondary skills/education columns.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "Letter",
      bodyFont: "inter",
      headingFont: "jetbrains-mono",
      baseFontSizePt: 9.8,
      lineHeight: 1.34,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#0f766e",
      headerAlignment: "left",
      headingStyle: "uppercase-subtle",
      showPageNumbers: false,
    },
  },
  {
    id: "cadence-editorial",
    name: "Cadence Editorial",
    summary:
      "Centered editorial header with serif display headings and structured two-column body.",
    layout: "header-two-column",
    atsCompatibility: "strict",
    atsNote:
      "DOM reading order emits main career sections before secondary skills/education columns.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-sans-3",
      headingFont: "libre-baskerville",
      baseFontSizePt: 10.2,
      lineHeight: 1.38,
      marginHorizontalMm: 16,
      marginVerticalMm: 16,
      accentColor: "#7f1d1d",
      headerAlignment: "center",
      headingStyle: "underline",
      showPageNumbers: true,
    },
  },

  // -------------------------------------------------------------------------
  // 7–9: `sidebar-left` presets (modern ATS only)
  // -------------------------------------------------------------------------
  {
    id: "harbor-rail",
    name: "Harbor Rail",
    summary:
      "Soft slate left rail for skills, education, and credentials beside a spacious experience column.",
    layout: "sidebar-left",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-sans-3",
      headingFont: "source-sans-3",
      baseFontSizePt: 10,
      lineHeight: 1.35,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#1d4ed8",
      secondaryBackground: "#f1f5f9",
      headerAlignment: "left",
      headingStyle: "uppercase-subtle",
      showPageNumbers: false,
    },
  },
  {
    id: "canopy-rail",
    name: "Canopy Rail",
    summary:
      "Left sidebar layout with deep forest accents and crisp geometric headings.",
    layout: "sidebar-left",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "plus-jakarta-sans",
      headingFont: "plus-jakarta-sans",
      baseFontSizePt: 10,
      lineHeight: 1.36,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#14532d",
      secondaryBackground: "#f0fdf4",
      headerAlignment: "left",
      headingStyle: "accent-bar",
      showPageNumbers: false,
    },
  },
  {
    id: "atelier-rail",
    name: "Atelier Rail",
    summary:
      "Warm stone left rail pairing Merriweather headings with clean Inter body copy.",
    layout: "sidebar-left",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "inter",
      headingFont: "merriweather",
      baseFontSizePt: 9.8,
      lineHeight: 1.38,
      marginHorizontalMm: 14,
      marginVerticalMm: 15,
      accentColor: "#44403c",
      secondaryBackground: "#f5f5f4",
      headerAlignment: "left",
      headingStyle: "underline",
      showPageNumbers: false,
    },
  },

  // -------------------------------------------------------------------------
  // 10–12: `sidebar-right` presets (modern ATS only)
  // -------------------------------------------------------------------------
  {
    id: "beacon-aside",
    name: "Beacon Aside",
    summary:
      "Primary career narrative on the left with a dedicated right rail for skills and credentials.",
    layout: "sidebar-right",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "inter",
      headingFont: "inter",
      baseFontSizePt: 10,
      lineHeight: 1.35,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#4338ca",
      secondaryBackground: "#eef2ff",
      headerAlignment: "left",
      headingStyle: "accent-bar",
      showPageNumbers: false,
    },
  },
  {
    id: "foundry-aside",
    name: "Foundry Aside",
    summary:
      "Structured IBM Plex Sans layout with a subtle right-hand technical skills sidebar.",
    layout: "sidebar-right",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "Letter",
      bodyFont: "ibm-plex-sans",
      headingFont: "ibm-plex-sans",
      baseFontSizePt: 9.8,
      lineHeight: 1.33,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#b45309",
      secondaryBackground: "#f8fafc",
      headerAlignment: "left",
      headingStyle: "uppercase-subtle",
      showPageNumbers: false,
    },
  },
  {
    id: "solstice-aside",
    name: "Solstice Aside",
    summary:
      "Executive right-sidebar layout combining serif headings with readable sans-serif body prose.",
    layout: "sidebar-right",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-sans-3",
      headingFont: "source-serif-4",
      baseFontSizePt: 10.2,
      lineHeight: 1.38,
      marginHorizontalMm: 15,
      marginVerticalMm: 15,
      accentColor: "#6b21a8",
      secondaryBackground: "#faf5ff",
      headerAlignment: "left",
      headingStyle: "underline",
      showPageNumbers: true,
    },
  },
  // -------------------------------------------------------------------------
  // 14–18: Extended clean-room editorial, framed, and studio presets
  // -------------------------------------------------------------------------
  {
    id: "academic-minimal",
    name: "Academic Minimal",
    summary:
      "Ultra-clean single-column serif resume with generous whitespace and subtle uppercase headings.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "libre-baskerville",
      headingFont: "libre-baskerville",
      baseFontSizePt: 9.8,
      lineHeight: 1.42,
      marginHorizontalMm: 16,
      marginVerticalMm: 16,
      accentColor: "#18181b",
      headerAlignment: "center",
      headingStyle: "minimal",
      headingCase: "uppercase",
      entryStyle: "academic",
      showPageNumbers: true,
    },
  },
  {
    id: "oxford-banner",
    name: "Oxford Banner",
    summary:
      "Single-column executive layout with soft tinted section bands and crisp navy typography.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "source-sans-3",
      headingFont: "plus-jakarta-sans",
      baseFontSizePt: 10.2,
      lineHeight: 1.38,
      marginHorizontalMm: 15,
      marginVerticalMm: 14,
      accentColor: "#1e3a5f",
      headerAlignment: "left",
      headingStyle: "boxed-tint",
      headingCase: "uppercase",
      entryStyle: "academic",
      showPageNumbers: false,
    },
  },
  {
    id: "quartz-framed",
    name: "Quartz Framed",
    summary:
      "Refined single-column engineering CV with left-bordered section markers and tight scannability.",
    layout: "classic",
    atsCompatibility: "strict",
    atsNote: "Single-column linear flow compatible with strict and legacy ATS parsers.",
    sectionPlacement: {
      main: SECTION_TYPES,
      secondary: [],
    },
    defaultStyle: {
      pageSize: "Letter",
      bodyFont: "ibm-plex-sans",
      headingFont: "ibm-plex-sans",
      baseFontSizePt: 10,
      lineHeight: 1.35,
      marginHorizontalMm: 15,
      marginVerticalMm: 14,
      accentColor: "#0f766e",
      headerAlignment: "left",
      headingStyle: "left-border",
      headingCase: "capitalize",
      entryStyle: "inline",
      skillsLayout: "pills",
      showPageNumbers: false,
    },
  },
  {
    id: "nordic-split",
    name: "Nordic Split",
    summary:
      "Airy centered header over a balanced 2-column mix with compact multi-column skills.",
    layout: "header-two-column",
    atsCompatibility: "strict",
    atsNote: "Full-width header over structured two-column mix tuned for modern ATS parsing.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "plus-jakarta-sans",
      headingFont: "plus-jakarta-sans",
      baseFontSizePt: 10,
      lineHeight: 1.36,
      marginHorizontalMm: 14,
      marginVerticalMm: 14,
      accentColor: "#334155",
      headerAlignment: "center",
      headingStyle: "uppercase-subtle",
      skillsLayout: "compact",
      showPageNumbers: false,
    },
  },
  {
    id: "studio-rail",
    name: "Studio Rail",
    summary:
      "Modern left-rail studio layout pairing a tinted credentials sidebar with boxed section headings.",
    layout: "sidebar-left",
    atsCompatibility: "modern-only",
    atsNote:
      "Modern ATS only: multi-column sidebar layout may scramble reading order in legacy optical ATS parsers.",
    sectionPlacement: {
      main: TWO_COLUMN_MAIN_SECTIONS,
      secondary: TWO_COLUMN_SECONDARY_SECTIONS,
    },
    defaultStyle: {
      pageSize: "A4",
      bodyFont: "inter",
      headingFont: "plus-jakarta-sans",
      baseFontSizePt: 9.8,
      lineHeight: 1.35,
      marginHorizontalMm: 13,
      marginVerticalMm: 13,
      accentColor: "#be123c",
      secondaryBackground: "#f8f5f2",
      headerAlignment: "left",
      headingStyle: "boxed-tint",
      skillsLayout: "pills",
      showPageNumbers: true,
    },
  },
];
