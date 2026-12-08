import { cvDocumentSchema, type CvDocument } from "./schema";
import { getTemplateOrDefault } from "./templates";

/** Curate only fictional gallery examples. A user's document is never shortened. */
export function createTemplateSampleDocument(document: CvDocument, templateId?: string | null): CvDocument {
  const preset = getTemplateOrDefault(templateId);
  const copy = cvDocumentSchema.parse(document);
  if (preset.layout !== "classic") return copy;

  const academic = copy.sections.some(section => section.type === "publications");
  return cvDocumentSchema.parse({
    ...copy,
    sections: copy.sections
      .filter(section => !["awards", "languages", "volunteering", "custom"].includes(section.type))
      .filter(section => !(academic && section.type === "projects"))
      .map(section => ({
        ...section,
        entries: section.entries.slice(0, section.type === "skills" ? 4 : 2).map(entry => ({
          ...entry,
          ...("bullets" in entry ? { bullets: entry.bullets.slice(0, 2) } : {}),
        })),
      })),
  });
}
