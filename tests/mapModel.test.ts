import { describe, expect, it } from "vitest";
import {
  createMapDoc,
  fitMapZoom,
  MAP_COLS,
  MAP_ROWS,
  maxTileIndex,
  paintMapCell,
  parseMapFile,
  rectFillFromSnapshot,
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

  it("pencil with selectedTile 0 writes empty", () => {
    let doc = createMapDoc();
    doc = { ...doc, selectedTile: 1, tool: "pencil" };
    doc = paintMapCell(doc, 2, 2);
    expect(doc.cells[2 * MAP_COLS + 2]).toBe(1);
    doc = { ...doc, selectedTile: 0 };
    doc = paintMapCell(doc, 2, 2);
    expect(doc.cells[2 * MAP_COLS + 2]).toBe(0);
  });

  it("allows pencil tile 1 when max tile for a 16-size sheet is 1", () => {
    expect(maxTileIndex(16)).toBe(1);
    let doc = createMapDoc();
    doc = { ...doc, selectedTile: 1, tool: "pencil" };
    doc = paintMapCell(doc, 0, 0);
    expect(doc.cells[0]).toBe(1);
    expect(validateMapFileJson(serializeMapDoc(doc), 1)).toBe(true);
  });

  it("rectFillFromSnapshot 1×1 writes one cell and leaves the rest from snapshot", () => {
    const snapshot = new Uint16Array(MAP_COLS * MAP_ROWS);
    snapshot[5] = 4;
    snapshot[MAP_COLS + 3] = 2;
    const cells = rectFillFromSnapshot(snapshot, 7, 8, 7, 8, 9);
    expect(cells[8 * MAP_COLS + 7]).toBe(9);
    expect(cells[5]).toBe(4);
    expect(cells[MAP_COLS + 3]).toBe(2);
    const doc = rectFillMap(
      { ...createMapDoc(), selectedTile: 9, tool: "rect", cells: snapshot },
      snapshot,
      1,
      2,
      1,
      2,
    );
    expect(doc.cells[2 * MAP_COLS + 1]).toBe(9);
    expect(doc.cells[5]).toBe(4);
  });

  it("rect fills an axis-aligned region", () => {
    let doc = createMapDoc();
    const snapshot = new Uint16Array(doc.cells);
    doc = { ...doc, selectedTile: 3, tool: "rect" };
    doc = rectFillMap(doc, snapshot, 0, 0, 2, 1);
    expect(doc.cells[0]).toBe(3);
    expect(doc.cells[2]).toBe(3);
    expect(doc.cells[MAP_COLS]).toBe(3);
    expect(doc.cells[MAP_COLS + 2]).toBe(3);
    expect(doc.cells[MAP_COLS + 3]).toBe(0);
  });

  it("rect refill from pointerdown snapshot drops tiles outside a shrinking drag", () => {
    let doc = createMapDoc();
    doc = { ...doc, selectedTile: 5, tool: "pencil" };
    doc = paintMapCell(doc, 3, 0);
    doc = paintMapCell(doc, 0, 3);
    const snapshot = new Uint16Array(doc.cells);
    const large = rectFillFromSnapshot(snapshot, 0, 0, 4, 4, 7);
    const small = rectFillFromSnapshot(snapshot, 0, 0, 1, 1, 7);
    for (let i = 0; i < large.length; i += 1) {
      const inSmall = i <= MAP_COLS + 1;
      const x = i % MAP_COLS;
      const y = Math.floor(i / MAP_COLS);
      const insideSmall = x <= 1 && y <= 1;
      if (insideSmall) {
        expect(small[i]).toBe(7);
      } else {
        expect(small[i]).toBe(snapshot[i]);
      }
      if (!insideSmall && large[i] === 7) {
        expect(small[i]).not.toBe(7);
      }
    }
  });

  it("counts tiles from 16 / 32 / 64 sheets", () => {
    expect(tileGridDim(16)).toBe(1);
    expect(tileCountFromSheetSize(16)).toBe(1);
    expect(tileCountFromSheetSize(32)).toBe(4);
    expect(tileCountFromSheetSize(64)).toBe(16);
  });

  it("maxTileIndex includes empty tile 0 through sheet tile count", () => {
    expect(maxTileIndex(null)).toBe(0);
    expect(maxTileIndex(16)).toBe(1);
    expect(maxTileIndex(32)).toBe(4);
    expect(maxTileIndex(64)).toBe(16);
  });

  it("round-trips JSON and validates tile indices", () => {
    let doc = createMapDoc();
    doc = paintMapCell({ ...doc, selectedTile: 1, tool: "pencil" }, 0, 0);
    const json = serializeMapDoc(doc);
    expect(validateMapFileJson(json, 1)).toBe(true);
    const loaded = parseMapFile(json, 1);
    expect(loaded?.cells[0]).toBe(1);
    expect(parseMapFile({ ...json, cells: [2, ...json.cells.slice(1)] }, 1)).toBeNull();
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