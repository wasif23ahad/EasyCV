import { z } from "zod";

export const CV_SCHEMA_VERSION = 1 as const;

export const SECTION_TYPES = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "publications",
  "languages",
  "awards",
  "volunteering",
  "custom",
] as const;

export type CvSectionType = (typeof SECTION_TYPES)[number];

export const LANGUAGE_PROFICIENCY_LEVELS = [
  "native",
  "fluent",
  "professional",
  "conversational",
  "elementary",
] as const;

export type LanguageProficiency = (typeof LANGUAGE_PROFICIENCY_LEVELS)[number];

export const PAGE_SIZES = ["A4", "Letter"] as const;
export type CvPageSize = (typeof PAGE_SIZES)[number];

export const TEXT_ALIGNMENTS = ["left", "center", "right", "justify"] as const;
export type CvTextAlign = (typeof TEXT_ALIGNMENTS)[number];

const SAFE_URL_PATTERN = /^(https?:\/\/|mailto:|tel:)[^\s]+$/i;
const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const entityIdSchema = z
  .string()
  .trim()
  .min(1, "ID must not be empty")
  .max(100, "ID must be at most 100 characters");

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => val === "" || SAFE_URL_PATTERN.test(val), {
    message: "URL must use http://, https://, mailto:, or tel:",
  });

export const cvLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((val) => SAFE_URL_PATTERN.test(val), {
      message: "Link URL must use http://, https://, mailto:, or tel:",
    }),
});

export type CvLink = z.infer<typeof cvLinkSchema>;

export const cvExtraDetailSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(160),
});

export type CvExtraDetail = z.infer<typeof cvExtraDetailSchema>;

const SAFE_PHOTO_URL_PATTERN =
  /^(https?:\/\/[^\s]+|data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$/i;

export const cvBasicsSchema = z.object({
  fullName: z.string().trim().max(140),
  headline: z.string().trim().max(180).optional(),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Invalid email address",
    }),
  phone: z.string().trim().max(50).optional(),
  location: z.string().trim().max(140).optional(),
  links: z.array(cvLinkSchema).max(12),
  extraDetails: z.array(cvExtraDetailSchema).max(10).optional(),
  photoUrl: z
    .string()
    .trim()
    .max(240_000)
    .refine((val) => val === "" || SAFE_PHOTO_URL_PATTERN.test(val), {
      message: "Photo must be an https URL or JPEG/PNG/WebP data URL",
    })
    .optional(),
});

export type CvBasics = z.infer<typeof cvBasicsSchema>;

const baseEntryFields = {
  id: entityIdSchema,
  sourceEntryId: entityIdSchema.optional(),
  hidden: z.boolean().optional(),
  textAlign: z.enum(TEXT_ALIGNMENTS).optional(),
};

export const summaryEntrySchema = z.object({
  ...baseEntryFields,
  content: z.string().max(4000),
});
export type SummaryEntry = z.infer<typeof summaryEntrySchema>;

export const experienceEntrySchema = z.object({
  ...baseEntryFields,
  company: z.string().trim().max(200),
  role: z.string().trim().max(200),
  location: z.string().trim().max(200).optional(),
  startDate: z.string().trim().max(40),
  endDate: z.string().trim().max(40).optional(),
  isCurrent: z.boolean().optional(),
  url: safeUrlSchema.optional(),
  summary: z.string().max(2000).optional(),
  bullets: z.array(z.string().max(1000)).max(30),
});
export type ExperienceEntry = z.infer<typeof experienceEntrySchema>;

export const educationEntrySchema = z.object({
  ...baseEntryFields,
  institution: z.string().trim().max(200),
  degree: z.string().trim().max(200),
  field: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
  gpa: z.string().trim().max(40).optional(),
  honors: z.string().trim().max(300).optional(),
  bullets: z.array(z.string().max(1000)).max(20),
});
export type EducationEntry = z.infer<typeof educationEntrySchema>;

export const skillGroupEntrySchema = z.object({
  ...baseEntryFields,
  category: z.string().trim().max(120),
  skills: z.array(z.string().trim().min(1).max(100)).max(60),
  proficiency: z.string().trim().max(60).optional(),
});
export type SkillGroupEntry = z.infer<typeof skillGroupEntrySchema>;

export const projectEntrySchema = z.object({
  ...baseEntryFields,
  name: z.string().trim().max(200),
  role: z.string().trim().max(200).optional(),
  url: safeUrlSchema.optional(),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
  technologies: z.array(z.string().trim().min(1).max(100)).max(40).optional(),
  summary: z.string().max(2000).optional(),
  bullets: z.array(z.string().max(1000)).max(20),
});
export type ProjectEntry = z.infer<typeof projectEntrySchema>;

export const certificationEntrySchema = z.object({
  ...baseEntryFields,
  name: z.string().trim().max(200),
  issuer: z.string().trim().max(200),
  issueDate: z.string().trim().max(40).optional(),
  expiryDate: z.string().trim().max(40).optional(),
  credentialId: z.string().trim().max(120).optional(),
  url: safeUrlSchema.optional(),
});
export type CertificationEntry = z.infer<typeof certificationEntrySchema>;

export const publicationEntrySchema = z.object({
  ...baseEntryFields,
  title: z.string().trim().max(300),
  publisher: z.string().trim().max(200),
  date: z.string().trim().max(40).optional(),
  authors: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  url: safeUrlSchema.optional(),
  summary: z.string().max(2000).optional(),
});
export type PublicationEntry = z.infer<typeof publicationEntrySchema>;

export const languageEntrySchema = z.object({
  ...baseEntryFields,
  language: z.string().trim().max(100),
  proficiency: z.enum(LANGUAGE_PROFICIENCY_LEVELS),
  certification: z.string().trim().max(120).optional(),
});
export type LanguageEntry = z.infer<typeof languageEntrySchema>;

export const awardEntrySchema = z.object({
  ...baseEntryFields,
  title: z.string().trim().max(200),
  issuer: z.string().trim().max(200),
  date: z.string().trim().max(40).optional(),
  summary: z.string().max(1500).optional(),
});
export type AwardEntry = z.infer<typeof awardEntrySchema>;

export const volunteeringEntrySchema = z.object({
  ...baseEntryFields,
  organization: z.string().trim().max(200),
  role: z.string().trim().max(200),
  location: z.string().trim().max(200).optional(),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
  isCurrent: z.boolean().optional(),
  bullets: z.array(z.string().max(1000)).max(20),
});
export type VolunteeringEntry = z.infer<typeof volunteeringEntrySchema>;

export const customEntrySchema = z.object({
  ...baseEntryFields,
  title: z.string().trim().max(200),
  subtitle: z.string().trim().max(200).optional(),
  date: z.string().trim().max(80).optional(),
  location: z.string().trim().max(200).optional(),
  url: safeUrlSchema.optional(),
  bullets: z.array(z.string().max(1000)).max(20),
});
export type CustomEntry = z.infer<typeof customEntrySchema>;

const baseSectionFields = {
  id: entityIdSchema,
  title: z.string().trim().min(1).max(120),
  visible: z.boolean().optional(),
  pageBreakBefore: z.boolean().optional(),
};

export const summarySectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("summary"),
  entries: z.array(summaryEntrySchema).max(5),
});

export const experienceSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("experience"),
  entries: z.array(experienceEntrySchema).max(50),
});

export const educationSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("education"),
  entries: z.array(educationEntrySchema).max(30),
});

export const SKILLS_DISPLAY_STYLES = [
  "grouped",
  "grid",
  "compact",
  "pills",
] as const;
export type SkillsDisplayStyle = (typeof SKILLS_DISPLAY_STYLES)[number];

export const skillsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("skills"),
  entries: z.array(skillGroupEntrySchema).max(30),
  displayStyle: z.enum(SKILLS_DISPLAY_STYLES).optional(),
  columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});

export const projectsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("projects"),
  entries: z.array(projectEntrySchema).max(40),
});

export const certificationsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("certifications"),
  entries: z.array(certificationEntrySchema).max(40),
});

export const publicationsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("publications"),
  entries: z.array(publicationEntrySchema).max(50),
});

export const languagesSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("languages"),
  entries: z.array(languageEntrySchema).max(30),
});

export const awardsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("awards"),
  entries: z.array(awardEntrySchema).max(30),
});

export const volunteeringSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("volunteering"),
  entries: z.array(volunteeringEntrySchema).max(30),
});

export const customSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("custom"),
  entries: z.array(customEntrySchema).max(40),
});

export const cvSectionSchema = z.discriminatedUnion("type", [
  summarySectionSchema,
  experienceSectionSchema,
  educationSectionSchema,
  skillsSectionSchema,
  projectsSectionSchema,
  certificationsSectionSchema,
  publicationsSectionSchema,
  languagesSectionSchema,
  awardsSectionSchema,
  volunteeringSectionSchema,
  customSectionSchema,
]);

export type CvSection = z.infer<typeof cvSectionSchema>;
export type CvEntry = CvSection["entries"][number];

export const DATE_FORMATS = [
  "MMM YYYY",
  "MM/YYYY",
  "YYYY-MM",
  "MMMM YYYY",
] as const;
export type CvDateFormat = (typeof DATE_FORMATS)[number];

export const accentTargetsSchema = z.object({
  name: z.boolean().optional(),
  headline: z.boolean().optional(),
  headings: z.boolean().optional(),
  headingLines: z.boolean().optional(),
  links: z.boolean().optional(),
  dates: z.boolean().optional(),
  subtitles: z.boolean().optional(),
});
export type CvAccentTargets = z.infer<typeof accentTargetsSchema>;

export const cvStyleOverridesSchema = z.object({
  pageSize: z.enum(PAGE_SIZES).optional(),
  dateFormat: z.enum(DATE_FORMATS).optional(),
  bodyFont: z.string().trim().min(1).max(60).optional(),
  headingFont: z.string().trim().min(1).max(60).optional(),
  baseFontSizePt: z.number().min(8.5).max(14).optional(),
  nameSizeBoostPt: z.number().min(4).max(18).optional(),
  headlineSizeBoostPt: z.number().min(0).max(6).optional(),
  headingSizeBoostPt: z.number().min(-1).max(6).optional(),
  entryTitleSizeBoostPt: z.number().min(0).max(4).optional(),
  lineHeight: z.number().min(1.1).max(1.8).optional(),
  marginHorizontalMm: z.number().min(8).max(30).optional(),
  marginVerticalMm: z.number().min(8).max(30).optional(),
  columnRatio: z.number().min(28).max(46).optional(),
  accentColor: z
    .string()
    .regex(HEX_COLOR_PATTERN, "Accent color must be a hex color (#RGB or #RRGGBB)")
    .optional(),
  accentTargets: accentTargetsSchema.optional(),
  headerAlignment: z.enum(["left", "center"]).optional(),
  headerSeparator: z.enum(["bullet", "pipe", "icons"]).optional(),
  nameBold: z.boolean().optional(),
  headlineItalic: z.boolean().optional(),
  headingStyle: z
    .enum([
      "underline",
      "uppercase-subtle",
      "accent-bar",
      "minimal",
      "academic-rule",
      "boxed-tint",
      "left-border",
    ])
    .optional(),
  headingCase: z.enum(["uppercase", "capitalize"]).optional(),
  headingIcons: z.enum(["none", "outline"]).optional(),
  entryStyle: z.enum(["inline", "academic"]).optional(),
  dateLocationPosition: z.enum(["right", "left", "split"]).optional(),
  subtitlePlacement: z.enum(["same-line", "below"]).optional(),
  subtitleStyle: z.enum(["normal", "italic", "bold"]).optional(),
  bulletStyle: z.enum(["disc", "hyphen"]).optional(),
  bodyTextAlign: z.enum(TEXT_ALIGNMENTS).optional(),
  dateLocationOrder: z.enum(["date-first", "location-first"]).optional(),
  sectionSpacingMm: z.number().min(2).max(10).optional(),
  showPhoto: z.boolean().optional(),
  photoSizePx: z.number().min(44).max(112).optional(),
  photoShape: z.enum(["circle", "rounded", "square"]).optional(),
  photoGrayscale: z.boolean().optional(),
  linkUnderline: z.boolean().optional(),
  linkAccentColor: z.boolean().optional(),
  linkShowIcon: z.boolean().optional(),
  showPageNumbers: z.boolean().optional(),
  footerShowName: z.boolean().optional(),
  footerShowEmail: z.boolean().optional(),
  footerCustomText: z.string().trim().max(120).optional(),
  experienceOrder: z.enum(["role-company", "company-role"]).optional(),
  educationOrder: z.enum(["degree-school", "school-degree"]).optional(),
  skillsLayout: z.enum(SKILLS_DISPLAY_STYLES).optional(),
  skillsColumns: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});

export type CvStyleOverrides = z.infer<typeof cvStyleOverridesSchema>;

export const cvDocumentSchema = z.object({
  schemaVersion: z.literal(CV_SCHEMA_VERSION),
  basics: cvBasicsSchema,
  sections: z.array(cvSectionSchema).max(30),
});

export type CvDocument = z.infer<typeof cvDocumentSchema>;

export function getCvDocumentJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(cvDocumentSchema) as Record<string, unknown>;
}

export const cvDocumentJsonSchema: Record<string, unknown> =
  getCvDocumentJsonSchema();

export function createEmptyCvDocument(): CvDocument {
  return {
    schemaVersion: CV_SCHEMA_VERSION,
    basics: {
      fullName: "",
      email: "",
      links: [],
    },
    sections: [],
  };
}
