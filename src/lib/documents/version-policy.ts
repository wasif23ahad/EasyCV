import { cvDocumentSchema, type CvDocument } from "@/lib/cv/schema";
import { scoreCv } from "@/lib/cv/score";
import { validateCv } from "@/lib/cv/validate";
import { ServiceError } from "@/lib/security/request";

/** The persistence boundary owns validation and derived metadata for REST and MCP. */
export function versionPolicy(document: CvDocument, master: CvDocument, templateId: string, jobDescription?: string) {
  const parsed = cvDocumentSchema.parse(document);
  const validation = validateCv(parsed, { masterCv: master });
  if (!validation.valid) throw new ServiceError(422, "validation_failed", "Fix the blocking CV policy errors before saving.", { validation });
  return {
    policyVersion: validation.policyVersion,
    validationWarnings: validation.warnings,
    scoreSnapshot: {
      deterministic: scoreCv(parsed, { templateId, jobDescription }),
      jobDescriptionProvided: Boolean(jobDescription?.trim()),
      computedAt: new Date().toISOString(),
    },
  };
}
