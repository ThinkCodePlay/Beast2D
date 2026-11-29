import { describe, expect, it } from "vitest";
import {
  createMapDoc,
  fitMapZoom,
  MAP_COLS,
  MAP_ROWS,
  paintMapCell,
  parseMapFile,
  rectFillMap,
  serializeMapDoc,
  tileCountFromSheetSize,
  tileGridDim,
  toolFromMapKey,
  validateMapFileJson,
} from "../src/editor/map/mapModel";

describe("map model", () => {
  it("uses a 20×15 grid defaulting to tile 0", () => {
    const doc = createMapDoc();
    expect(doc.cells.length).toBe(MAP_COLS * MAP_ROWS);
    expect(doc.cells.every((c) => c === 0)).toBe(true);
  });

  it("paints and erases with pencil / eraser", () => {
    let doc = createMapDoc();
    doc = { ...doc, selectedTile: 2, tool: "pencil" };
    doc = paintMapCell(doc, 1, 1);
    expect(doc.cells[MAP_COLS + 1]).toBe(2);
    doc = { ...doc, tool: "eraser" };
    doc = paintMapCell(doc, 1, 1);
    expect(doc.cells[MAP_COLS + 1]).toBe(0);
  });

  it("rect fills an axis-aligned region", () => {
    let doc = createMapDoc();
    doc = { ...doc, selectedTile: 3, tool: "rect" };
    doc = rectFillMap(doc, 0, 0, 2, 1);
    expect(doc.cells[0]).toBe(3);
    expect(doc.cells[2]).toBe(3);
    expect(doc.cells[MAP_COLS]).toBe(3);
    expect(doc.cells[MAP_COLS + 2]).toBe(3);
    expect(doc.cells[MAP_COLS + 3]).toBe(0);
  });

  it("counts tiles from 16 / 32 / 64 sheets", () => {
    expect(tileGridDim(16)).toBe(1);
    expect(tileCountFromSheetSize(16)).toBe(1);
    expect(tileCountFromSheetSize(32)).toBe(4);
    expect(tileCountFromSheetSize(64)).toBe(16);
  });

  it("round-trips JSON and validates tile indices", () => {
    let doc = createMapDoc();
    doc = paintMapCell({ ...doc, selectedTile: 1, tool: "pencil" }, 0, 0);
    const json = serializeMapDoc(doc);
    expect(validateMapFileJson(json, 15)).toBe(true);
    const loaded = parseMapFile(json, 15);
    expect(loaded?.cells[0]).toBe(1);
    expect(parseMapFile({ ...json, cells: [99, ...json.cells.slice(1)] }, 15)).toBeNull();
    expect(parseMapFile({ version: 1, cols: 10, rows: 15, cells: [] }, 15)).toBeNull();
  });

  it("integer-fits map zoom to panel size", () => {
    expect(fitMapZoom(640, 480)).toBe(2);
    expect(fitMapZoom(320, 240)).toBe(1);
    expect(fitMapZoom(100, 100)).toBe(1);
    expect(fitMapZoom(0, 0)).toBe(1);
  });

  it("maps tool keys", () => {
    expect(toolFromMapKey("p")).toBe("pencil");
    expect(toolFromMapKey("E")).toBe("eraser");
    expect(toolFromMapKey("r")).toBe("rect");
    expect(toolFromMapKey("z")).toBeNull();
  });
});