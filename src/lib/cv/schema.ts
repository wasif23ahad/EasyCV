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
  links: z.array(cvLinkSchema).max(10),
});

export type CvBasics = z.infer<typeof cvBasicsSchema>;

const baseEntryFields = {
  id: entityIdSchema,
  sourceEntryId: entityIdSchema.optional(),
  hidden: z.boolean().optional(),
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

export const skillsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("skills"),
  entries: z.array(skillGroupEntrySchema).max(30),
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

export const cvStyleOverridesSchema = z.object({
  pageSize: z.enum(PAGE_SIZES).optional(),
  bodyFont: z.string().trim().min(1).max(60).optional(),
  headingFont: z.string().trim().min(1).max(60).optional(),
  baseFontSizePt: z.number().min(8.5).max(14).optional(),
  lineHeight: z.number().min(1.1).max(1.8).optional(),
  marginHorizontalMm: z.number().min(8).max(30).optional(),
  marginVerticalMm: z.number().min(8).max(30).optional(),
  accentColor: z
    .string()
    .regex(HEX_COLOR_PATTERN, "Accent color must be a hex color (#RGB or #RRGGBB)")
    .optional(),
  headerAlignment: z.enum(["left", "center"]).optional(),
  headingStyle: z
    .enum(["underline", "uppercase-subtle", "accent-bar", "minimal", "academic-rule"])
    .optional(),
  headingCase: z.enum(["uppercase", "capitalize"]).optional(),
  entryStyle: z.enum(["inline", "academic"]).optional(),
  sectionSpacingMm: z.number().min(2).max(10).optional(),
  showPageNumbers: z.boolean().optional(),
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
