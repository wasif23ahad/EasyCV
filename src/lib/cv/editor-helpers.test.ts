import { describe, expect, it } from "vitest";
import { SECTION_TYPES, cvDocumentSchema } from "./schema";
import {
  createDefaultEntry,
  createDefaultSection,
  createHistoryState,
  createStarterCvDocument,
  pushHistory,
  redoHistory,
  reorderItems,
  undoHistory,
} from "./editor-helpers";

describe("CV editor pure helpers", () => {
  it("builds a schema-valid starter CV document and defaults for all 11 section types", () => {
    const starter = createStarterCvDocument();
    expect(cvDocumentSchema.safeParse(starter).success).toBe(true);

    const allSectionsDoc = {
      ...starter,
      sections: SECTION_TYPES.map((type) => createDefaultSection(type)),
    };
    expect(cvDocumentSchema.safeParse(allSectionsDoc).success).toBe(true);
    for (const type of SECTION_TYPES) {
      expect(createDefaultEntry(type).id).toBeTruthy();
    }
  });

  it("reorders items immutably for drag-and-drop without mutating the source array", () => {
    const original = ["a", "b", "c", "d"];
    expect(reorderItems(original, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(reorderItems(original, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(reorderItems(original, 1, 1)).toEqual(["a", "b", "c", "d"]);
    expect(reorderItems(original, -1, 2)).toEqual(["a", "b", "c", "d"]);
    expect(original).toEqual(["a", "b", "c", "d"]);
  });

  it("tracks undo/redo history cleanly with bounded depth and future clearing on new edits", () => {
    let state = createHistoryState("v0");
    state = pushHistory(state, "v1", 3);
    state = pushHistory(state, "v2", 3);
    state = pushHistory(state, "v3", 3);
    state = pushHistory(state, "v4", 3);

    expect(state.present).toBe("v4");
    expect(state.past).toEqual(["v1", "v2", "v3"]);

    state = undoHistory(state);
    expect(state.present).toBe("v3");
    expect(state.future).toEqual(["v4"]);

    state = undoHistory(state);
    expect(state.present).toBe("v2");

    state = redoHistory(state);
    expect(state.present).toBe("v3");

    state = pushHistory(state, "v3-branch", 3);
    expect(state.future).toEqual([]);
    expect(state.present).toBe("v3-branch");
  });
});
