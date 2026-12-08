import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDocument } from "@/lib/cv/schema";
import { saveGuestDraft } from "./guest-draft";
afterEach(() => vi.unstubAllGlobals());
describe("guest draft storage", () => {
  it("reports success only after writing and reports storage denial explicitly", () => {
    const input = { document: createEmptyCvDocument(), templateId: "classic-clean" };
    vi.stubGlobal("window", { localStorage: { setItem: vi.fn() } });
    expect(saveGuestDraft(input)).toEqual({ success: true });
    vi.stubGlobal("window", { localStorage: { setItem() { throw new Error("quota"); } } });
    expect(saveGuestDraft(input)).toEqual({ success: false });
  });
});
