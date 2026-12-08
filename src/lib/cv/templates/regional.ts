import { SECTION_TYPES } from "../schema";
import type { CvTemplatePreset, TemplateDefaultStyle } from "./types";

const PROFESSIONAL_STYLE: TemplateDefaultStyle = {
  pageSize: "A4", bodyFont: "inter", headingFont: "inter", baseFontSizePt: 10.5,
  lineHeight: 1.38, marginHorizontalMm: 16, marginVerticalMm: 15,
  accentColor: "#153b45", headerAlignment: "left", headingStyle: "underline",
  headingCase: "uppercase", headerSeparator: "bullet", showPhoto: false,
  dateFormat: "MMM YYYY", showPageNumbers: false, sectionSpacingMm: 4,
};

/** Original regional presets share the same document renderer as the editor and PDF. */
export const REGIONAL_TEMPLATE_PRESETS: readonly CvTemplatePreset[] = [
  {
    id: "dhaka-professional", name: "Dhaka Professional", marketTag: "Bangladesh · A4",
    summary: "Confident teal rules and a spacious nameplate. A versatile starting point for local companies and graduate applications.",
    bestFor: ["Bangladesh", "Graduates", "Business"], layout: "classic", atsCompatibility: "strict",
    atsNote: "Single-column text with conventional headings. Follow the employer's instructions for photos or additional details.",
    sectionPlacement: { main: SECTION_TYPES, secondary: [] },
    defaultStyle: { ...PROFESSIONAL_STYLE, accentColor: "#13665c", headingStyle: "left-border", nameSizeBoostPt: 13 },
  },
  {
    id: "us-focus", name: "US Focus", marketTag: "USA · US Letter",
    summary: "A precise, photo-free resume with compact achievement bullets, restrained ink typography and a clear chronological flow.",
    bestFor: ["USA", "Engineering", "Remote"], layout: "classic", atsCompatibility: "strict",
    atsNote: "Single-column reading order and standard headings support straightforward text extraction. No template guarantees an ATS result.",
    sectionPlacement: { main: SECTION_TYPES, secondary: [] },
    defaultStyle: { ...PROFESSIONAL_STYLE, pageSize: "Letter", accentColor: "#172b46", headingStyle: "minimal", bodyFont: "source-sans-3", headingFont: "source-sans-3", headerAlignment: "center" },
  },
  {
    id: "canada-modern", name: "Canada Modern", marketTag: "Canada · US Letter",
    summary: "Quiet navy typography and crisp section rules put relevant experience and transferable skills at the centre.",
    bestFor: ["Canada", "Operations", "Career change"], layout: "classic", atsCompatibility: "strict",
    atsNote: "Photo-free, single-column layout with selectable text and conventional section headings.",
    sectionPlacement: { main: SECTION_TYPES, secondary: [] },
    defaultStyle: { ...PROFESSIONAL_STYLE, pageSize: "Letter", accentColor: "#243a52", headingFont: "plus-jakarta-sans", headingStyle: "underline", subtitleStyle: "normal", headerSeparator: "pipe" },
  },
  {
    id: "dublin-essential", name: "Dublin Essential", marketTag: "Ireland · A4",
    summary: "A refined Irish CV with a short profile, generous margins and understated serif section headings.",
    bestFor: ["Ireland", "Consulting", "Professional services"], layout: "classic", atsCompatibility: "strict",
    atsNote: "Photo-free A4 layout. A second page remains available when your relevant experience needs it.",
    sectionPlacement: { main: SECTION_TYPES, secondary: [] },
    defaultStyle: { ...PROFESSIONAL_STYLE, headingFont: "source-serif-4", accentColor: "#274e49", headingStyle: "academic-rule", headingCase: "capitalize", headerAlignment: "left" },
  },
  {
    id: "sydney-professional", name: "Sydney Professional", marketTag: "Australia · A4",
    summary: "Clear blue-grey headings, readable body text and a strong career profile for Australian applications.",
    bestFor: ["Australia", "Business", "Technical roles"], layout: "classic", atsCompatibility: "strict",
    atsNote: "Photo-free A4 layout with a straightforward reading order. Resume length can grow with your career.",
    sectionPlacement: { main: SECTION_TYPES, secondary: [] },
    defaultStyle: { ...PROFESSIONAL_STYLE, bodyFont: "source-sans-3", headingFont: "plus-jakarta-sans", accentColor: "#334e68", headingStyle: "uppercase-subtle", baseFontSizePt: 11 },
  },
  {
    id: "remote-portfolio", name: "Remote Portfolio", marketTag: "Remote · Bangladesh to global",
    summary: "A full-width introduction and two balanced columns pair your work story with skills, education and credentials.",
    bestFor: ["Remote", "Product", "Software"], layout: "header-two-column", atsCompatibility: "modern-only",
    atsNote: "Two columns suit direct sharing and modern ATS workflows; choose a single-column format when a portal requests it.",
    sectionPlacement: {
      main: ["summary", "experience", "projects", "publications", "volunteering", "custom"],
      secondary: ["skills", "education", "certifications", "awards", "languages"],
    },
    defaultStyle: { ...PROFESSIONAL_STYLE, accentColor: "#13665c", headingStyle: "left-border", columnRatio: 34, secondaryBackground: "#f2f7f6", baseFontSizePt: 10 },
  },
];
