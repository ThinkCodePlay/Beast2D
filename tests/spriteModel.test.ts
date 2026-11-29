import { describe, expect, it } from "vitest";
import { nearestPaletteIndex, indicesToRgba } from "../src/core/sprite/rgba";
import {
  applyPointer,
  bucketFill,
  createSpriteDoc,
  createUndoStack,
  popUndo,
  pushUndo,
  resizeSpriteDoc,
  spriteGridSizeFromImage,
  toolFromKey,
} from "../src/editor/sprite/spriteModel";

describe("sprite model", () => {
  it("paints and erases cells", () => {
    let doc = createSpriteDoc(16);
    doc = { ...doc, color: 10 };
    doc = applyPointer(doc, 2, 3);
    expect(doc.cells[3 * 16 + 2]).toBe(10);
    doc = { ...doc, tool: "eraser" };
    doc = applyPointer(doc, 2, 3);
    expect(doc.cells[3 * 16 + 2]).toBe(-1);
  });

  it("bucket fills a region", () => {
    let doc = createSpriteDoc(4);
    doc = { ...doc, color: 2 };
    doc = applyPointer(doc, 3, 3);
    doc = { ...doc, tool: "bucket", color: 8 };
    doc = bucketFill(doc, 0, 0);
    expect(doc.cells[0]).toBe(8);
    expect(doc.cells[3 * 4 + 3]).toBe(2);
    expect(doc.cells.filter((c) => c === 8).length).toBe(15);
  });

  it("eyedropper picks palette index", () => {
    let doc = createSpriteDoc(8);
    doc = { ...doc, color: 3, tool: "pencil" };
    doc = applyPointer(doc, 1, 1);
    doc = { ...doc, tool: "eyedropper", color: 0 };
    doc = applyPointer(doc, 1, 1);
    expect(doc.color).toBe(3);
  });

  it("undo restores prior cells", () => {
    let doc = createSpriteDoc(4);
    let stack = createUndoStack();
    stack = pushUndo(stack, doc.cells);
    doc = applyPointer({ ...doc, tool: "pencil", color: 2 }, 0, 0);
    const undone = popUndo(stack, doc);
    expect(undone).not.toBeNull();
    expect(undone!.doc.cells[0]).toBe(-1);
  });

  it("resizes keeping top-left pixels", () => {
    let doc = createSpriteDoc(16);
    doc = applyPointer({ ...doc, color: 7 }, 0, 0);
    doc = resizeSpriteDoc(doc, 32);
    expect(doc.size).toBe(32);
    expect(doc.cells[0]).toBe(7);
    expect(doc.cells[31 * 32 + 31]).toBe(-1);
  });

  it("maps tool keys", () => {
    expect(toolFromKey("p")).toBe("pencil");
    expect(toolFromKey("G")).toBe("bucket");
    expect(toolFromKey("x")).toBeNull();
  });

  it("reads grid size from square PNG dimensions", () => {
    expect(spriteGridSizeFromImage(16, 16)).toBe(16);
    expect(spriteGridSizeFromImage(32, 32)).toBe(32);
    expect(spriteGridSizeFromImage(24, 24)).toBeNull();
    expect(spriteGridSizeFromImage(32, 16)).toBeNull();
  });
});

describe("sprite rgba", () => {
  it("quantizes to Beast2D16", () => {
    expect(nearestPaletteIndex(244, 234, 210, 255)).toBe(4);
    expect(nearestPaletteIndex(0, 0, 0, 0)).toBe(-1);
  });

  it("encodes indices to rgba", () => {
    const cells = new Int8Array([4, -1]);
    const rgba = indicesToRgba(1, 2, cells);
    expect(rgba.length).toBe(8);
    expect(rgba[0]).toBe(244);
    expect(rgba[7]).toBe(0);
  });
});