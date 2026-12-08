import { z } from "zod";
import {
  cvDocumentSchema,
  cvStyleOverridesSchema,
  type CvDocument,
  type CvStyleOverrides,
} from "@/lib/cv/schema";
import { DEFAULT_TEMPLATE_ID } from "@/lib/cv/templates";

export const GUEST_DRAFT_STORAGE_KEY = "easycv:guest-draft:v1";

const guestDraftSchema = z.object({
  document: cvDocumentSchema,
  templateId: z.string().min(1).max(120).default(DEFAULT_TEMPLATE_ID),
  styleOverrides: cvStyleOverridesSchema.optional(),
  updatedAt: z.string(),
});

export interface GuestDraft {
  document: CvDocument;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
  updatedAt: string;
}

export function loadGuestDraft(): GuestDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = guestDraftSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function saveGuestDraft(input: {
  document: CvDocument;
  templateId: string;
  styleOverrides?: CvStyleOverrides;
}): { success: boolean } {
  if (typeof window === "undefined") return { success: false };
  try {
    const payload: GuestDraft = {
      document: input.document,
      templateId: input.templateId,
      styleOverrides: input.styleOverrides,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      GUEST_DRAFT_STORAGE_KEY,
      JSON.stringify(payload),
    );
    return { success: true };
  } catch {
    return { success: false };
  }
}

export function clearGuestDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasGuestDraft(): boolean {
  return loadGuestDraft() !== null;
}
