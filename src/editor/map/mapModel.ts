import { PIXEL_GRID } from "../../core/display";
import { SPRITE_GRID_SIZES, spriteGridSizeFromImage, type SpriteGridSize } from "../sprite/spriteModel";
import { fitPreviewScale } from "../consoleLayout";

export const MAP_COLS = 20;
export const MAP_ROWS = 15;
export const TILE_PX = PIXEL_GRID;

export const MAP_DESIGN_WIDTH = MAP_COLS * TILE_PX;
export const MAP_DESIGN_HEIGHT = MAP_ROWS * TILE_PX;

export type MapTool = "pencil" | "eraser" | "rect";

export type MapDoc = {
  cells: Uint16Array;
  selectedTile: number;
  tool: MapTool;
  zoom: number;
};

export type MapFileV1 = {
  version: 1;
  cols: typeof MAP_COLS;
  rows: typeof MAP_ROWS;
  cells: number[];
};

export function createMapDoc(): MapDoc {
  return {
    cells: new Uint16Array(MAP_COLS * MAP_ROWS),
    selectedTile: 1,
    tool: "pencil",
    zoom: 1,
  };
}

export function tileGridDim(sheetSize: SpriteGridSize): number {
  return sheetSize / TILE_PX;
}

export function tileCountFromSheetSize(sheetSize: SpriteGridSize): number {
  const dim = tileGridDim(sheetSize);
  return dim * dim;
}

export function maxTileIndex(sheetSize: SpriteGridSize | null): number {
  if (!sheetSize) return 0;
  return tileCountFromSheetSize(sheetSize);
}

export function clampMapZoom(zoom: number, min = 1, max = 32): number {
  return Math.min(max, Math.max(min, Math.round(zoom)));
}

export function fitMapZoom(panelWidth: number, panelHeight: number): number {
  return fitPreviewScale(panelWidth, panelHeight, MAP_DESIGN_WIDTH, MAP_DESIGN_HEIGHT);
}

export function fitSheetTileZoom(
  panelWidth: number,
  panelHeight: number,
  sheetSize: SpriteGridSize,
): number {
  const dim = tileGridDim(sheetSize);
  return fitPreviewScale(panelWidth, panelHeight, dim * TILE_PX, dim * TILE_PX);
}

export function inMapBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_COLS && y < MAP_ROWS;
}

export function setMapCell(doc: MapDoc, x: number, y: number, tile: number): MapDoc {
  if (!inMapBounds(x, y)) return doc;
  const cells = new Uint16Array(doc.cells);
  cells[y * MAP_COLS + x] = tile;
  return { ...doc, cells };
}

export function paintMapCell(doc: MapDoc, x: number, y: number): MapDoc {
  if (!inMapBounds(x, y)) return doc;
  const tile = doc.tool === "eraser" ? 0 : doc.selectedTile;
  return setMapCell(doc, x, y, tile);
}

export function rectFillFromSnapshot(
  snapshot: Uint16Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tile: number,
): Uint16Array {
  const minX = Math.max(0, Math.min(x0, x1));
  const maxX = Math.min(MAP_COLS - 1, Math.max(x0, x1));
  const minY = Math.max(0, Math.min(y0, y1));
  const maxY = Math.min(MAP_ROWS - 1, Math.max(y0, y1));
  const cells = new Uint16Array(snapshot);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      cells[y * MAP_COLS + x] = tile;
    }
  }
  return cells;
}

export function rectFillMap(
  doc: MapDoc,
  snapshot: Uint16Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): MapDoc {
  if (doc.tool !== "rect") return doc;
  const cells = rectFillFromSnapshot(snapshot, x0, y0, x1, y1, doc.selectedTile);
  return { ...doc, cells };
}

export function serializeMapDoc(doc: MapDoc): MapFileV1 {
  return {
    version: 1,
    cols: MAP_COLS,
    rows: MAP_ROWS,
    cells: [...doc.cells],
  };
}

export function parseMapFile(raw: unknown, maxTile: number): MapDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const file = raw as Partial<MapFileV1>;
  if (file.version !== 1) return null;
  if (file.cols !== MAP_COLS || file.rows !== MAP_ROWS) return null;
  if (!Array.isArray(file.cells) || file.cells.length !== MAP_COLS * MAP_ROWS) return null;
  const cells = new Uint16Array(MAP_COLS * MAP_ROWS);
  for (let i = 0; i < cells.length; i += 1) {
    const n = file.cells[i];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > maxTile) return null;
    cells[i] = n;
  }
  return { ...createMapDoc(), cells };
}

export function validateMapFileJson(json: unknown, maxTile: number): json is MapFileV1 {
  return parseMapFile(json, maxTile) !== null;
}

export function toolFromMapKey(key: string): MapTool | null {
  const k = key.toLowerCase();
  if (k === "p") return "pencil";
  if (k === "e") return "eraser";
  if (k === "r") return "rect";
  return null;
}

export function sheetSizeFromLoadedImage(width: number, height: number): SpriteGridSize | null {
  return spriteGridSizeFromImage(width, height);
}

export const MAP_SHEET_SIZES = SPRITE_GRID_SIZES;