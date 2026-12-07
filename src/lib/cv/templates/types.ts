import type {
  CvAccentTargets,
  CvDateFormat,
  CvPageSize,
  CvSectionType,
  CvTextAlign,
  SkillsDisplayStyle,
} from "../schema";

export const LAYOUT_PRIMITIVES = [
  "classic",
  "sidebar-left",
  "sidebar-right",
  "header-two-column",
] as const;

export type LayoutPrimitive = (typeof LAYOUT_PRIMITIVES)[number];

export const ATS_COMPATIBILITY_TIERS = ["strict", "modern-only"] as const;
export type AtsCompatibilityTier = (typeof ATS_COMPATIBILITY_TIERS)[number];

export const HEADING_STYLES = [
  "underline",
  "uppercase-subtle",
  "accent-bar",
  "minimal",
  "academic-rule",
  "boxed-tint",
  "left-border",
] as const;
export type HeadingStyle = (typeof HEADING_STYLES)[number];

export const ENTRY_STYLES = ["inline", "academic"] as const;
export type EntryStyle = (typeof ENTRY_STYLES)[number];

export const HEADING_CASES = ["uppercase", "capitalize"] as const;
export type HeadingCase = (typeof HEADING_CASES)[number];

export const HEADER_ALIGNMENTS = ["left", "center"] as const;
export type HeaderAlignment = (typeof HEADER_ALIGNMENTS)[number];

export const SELF_HOSTED_FONTS = [
  {
    id: "inter",
    label: "Inter",
    category: "sans",
    fontsourcePackage: "@fontsource/inter",
    cssStack: '"Inter", ui-sans-serif, system-ui, sans-serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "source-sans-3",
    label: "Source Sans 3",
    category: "sans",
    fontsourcePackage: "@fontsource/source-sans-3",
    cssStack: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "ibm-plex-sans",
    label: "IBM Plex Sans",
    category: "sans",
    fontsourcePackage: "@fontsource/ibm-plex-sans",
    cssStack: '"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "plus-jakarta-sans",
    label: "Plus Jakarta Sans",
    category: "sans",
    fontsourcePackage: "@fontsource/plus-jakarta-sans",
    cssStack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "source-serif-4",
    label: "Source Serif 4",
    category: "serif",
    fontsourcePackage: "@fontsource/source-serif-4",
    cssStack: '"Source Serif 4", Georgia, serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "libre-baskerville",
    label: "Libre Baskerville",
    category: "serif",
    fontsourcePackage: "@fontsource/libre-baskerville",
    cssStack: '"Libre Baskerville", Georgia, serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "merriweather",
    label: "Merriweather",
    category: "serif",
    fontsourcePackage: "@fontsource/merriweather",
    cssStack: '"Merriweather", Georgia, serif',
    license: "SIL OFL 1.1",
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    category: "mono",
    fontsourcePackage: "@fontsource/jetbrains-mono",
    cssStack: '"JetBrains Mono", ui-monospace, monospace',
    license: "SIL OFL 1.1",
  },
] as const;

export type SelfHostedFontId = (typeof SELF_HOSTED_FONTS)[number]["id"];

export interface TemplateSectionPlacement {
  main: readonly CvSectionType[];
  secondary: readonly CvSectionType[];
}

export interface TemplateDefaultStyle {
  pageSize: CvPageSize;
  dateFormat?: CvDateFormat;
  bodyFont: SelfHostedFontId;
  headingFont: SelfHostedFontId;
  baseFontSizePt: number;
  nameSizeBoostPt?: number;
  headlineSizeBoostPt?: number;
  headingSizeBoostPt?: number;
  entryTitleSizeBoostPt?: number;
  lineHeight: number;
  marginHorizontalMm: number;
  marginVerticalMm: number;
  columnRatio?: number;
  accentColor: string;
  accentTargets?: CvAccentTargets;
  secondaryBackground?: string;
  headerAlignment: HeaderAlignment;
  headerSeparator?: "bullet" | "pipe" | "icons";
  nameBold?: boolean;
  headlineItalic?: boolean;
  headingStyle: HeadingStyle;
  headingCase?: HeadingCase;
  headingIcons?: "none" | "outline";
  entryStyle?: EntryStyle;
  dateLocationPosition?: "right" | "left" | "split";
  subtitlePlacement?: "same-line" | "below";
  subtitleStyle?: "normal" | "italic" | "bold";
  bulletStyle?: "disc" | "hyphen";
  bodyTextAlign?: CvTextAlign;
  dateLocationOrder?: "date-first" | "location-first";
  sectionSpacingMm?: number;
  showPhoto?: boolean;
  photoSizePx?: number;
  photoShape?: "circle" | "rounded" | "square";
  photoGrayscale?: boolean;
  linkUnderline?: boolean;
  linkAccentColor?: boolean;
  linkShowIcon?: boolean;
  showPageNumbers: boolean;
  footerShowName?: boolean;
  footerShowEmail?: boolean;
  footerCustomText?: string;
  experienceOrder?: "role-company" | "company-role";
  educationOrder?: "degree-school" | "school-degree";
  skillsLayout?: SkillsDisplayStyle;
  skillsColumns?: 1 | 2 | 3;
}

export interface CvTemplatePreset {
  id: string;
  name: string;
  summary: string;
  marketTag?: string;
  bestFor?: readonly string[];
  layout: LayoutPrimitive;
  atsCompatibility: AtsCompatibilityTier;
  atsNote: string;
  sectionPlacement: TemplateSectionPlacement;
  defaultStyle: TemplateDefaultStyle;
}
