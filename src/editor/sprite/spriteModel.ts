export type SpriteTool = "pencil" | "eraser" | "bucket" | "eyedropper";

export const SPRITE_GRID_SIZES = [16, 32, 64] as const;
export type SpriteGridSize = (typeof SPRITE_GRID_SIZES)[number];

/** Square 16 / 32 / 64 PNGs map to the editor grid; other dimensions keep the current size. */
export function spriteGridSizeFromImage(width: number, height: number): SpriteGridSize | null {
  if (width !== height) return null;
  if (!(SPRITE_GRID_SIZES as readonly number[]).includes(width)) return null;
  return width as SpriteGridSize;
}

const MAX_UNDO = 48;

export type SpriteDoc = {
  size: SpriteGridSize;
  cells: Int8Array;
  color: number;
  tool: SpriteTool;
  zoom: number;
};

export function createSpriteDoc(size: SpriteGridSize = 16): SpriteDoc {
  return {
    size,
    cells: new Int8Array(size * size).fill(-1),
    color: 4,
    tool: "pencil",
    zoom: 8,
  };
}

export function cloneCells(cells: Int8Array): Int8Array {
  return new Int8Array(cells);
}

export function resizeSpriteDoc(doc: SpriteDoc, nextSize: SpriteGridSize): SpriteDoc {
  if (nextSize === doc.size) return doc;
  const next = new Int8Array(nextSize * nextSize).fill(-1);
  const n = Math.min(doc.size, nextSize);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      next[y * nextSize + x] = doc.cells[y * doc.size + x]!;
    }
  }
  return { ...doc, size: nextSize, cells: next };
}

export function setCell(doc: SpriteDoc, x: number, y: number, index: number): SpriteDoc {
  if (x < 0 || y < 0 || x >= doc.size || y >= doc.size) return doc;
  const cells = cloneCells(doc.cells);
  cells[y * doc.size + x] = index;
  return { ...doc, cells };
}

export function paintCell(doc: SpriteDoc, x: number, y: number): SpriteDoc {
  if (doc.tool === "eyedropper") {
    const idx = doc.cells[y * doc.size + x]!;
    if (idx >= 0) return { ...doc, color: idx };
    return doc;
  }
  const index = doc.tool === "eraser" ? -1 : doc.color;
  return setCell(doc, x, y, index);
}

export function bucketFill(doc: SpriteDoc, x: number, y: number): SpriteDoc {
  if (doc.tool !== "bucket") return doc;
  if (x < 0 || y < 0 || x >= doc.size || y >= doc.size) return doc;
  const target = doc.cells[y * doc.size + x]!;
  const fill = doc.color;
  if (target === fill) return doc;
  const cells = cloneCells(doc.cells);
  const stack: [number, number][] = [[x, y]];
  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!;
    const i = cy * doc.size + cx;
    if (cells[i] !== target) continue;
    cells[i] = fill;
    if (cx > 0) stack.push([cx - 1, cy]);
    if (cx + 1 < doc.size) stack.push([cx + 1, cy]);
    if (cy > 0) stack.push([cx, cy - 1]);
    if (cy + 1 < doc.size) stack.push([cx, cy + 1]);
  }
  return { ...doc, cells };
}

export function applyPointer(doc: SpriteDoc, x: number, y: number): SpriteDoc {
  if (doc.tool === "bucket") return bucketFill(doc, x, y);
  return paintCell(doc, x, y);
}

export type SpriteUndoStack = {
  past: Int8Array[];
};

export function createUndoStack(): SpriteUndoStack {
  return { past: [] };
}

export function pushUndo(stack: SpriteUndoStack, cells: Int8Array): SpriteUndoStack {
  const past = [...stack.past, cloneCells(cells)];
  while (past.length > MAX_UNDO) past.shift();
  return { past };
}

export function popUndo(stack: SpriteUndoStack, doc: SpriteDoc): { stack: SpriteUndoStack; doc: SpriteDoc } | null {
  if (stack.past.length === 0) return null;
  const past = [...stack.past];
  const cells = past.pop()!;
  return { stack: { past }, doc: { ...doc, cells } };
}

export function cellsFromImageData(
  data: ImageData,
  size: SpriteGridSize,
  nearest: (r: number, g: number, b: number, a: number) => number,
): Int8Array {
  const cells = new Int8Array(size * size).fill(-1);
  const { width, height, data: px } = data;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sx = Math.min(width - 1, Math.floor((x * width) / size));
      const sy = Math.min(height - 1, Math.floor((y * height) / size));
      const i = (sy * width + sx) * 4;
      cells[y * size + x] = nearest(px[i]!, px[i + 1]!, px[i + 2]!, px[i + 3]!);
    }
  }
  return cells;
}

export function clampZoom(zoom: number, min = 1, max = 32): number {
  return Math.min(max, Math.max(min, Math.round(zoom)));
}

export function toolFromKey(key: string): SpriteTool | null {
  const k = key.toLowerCase();
  if (k === "p") return "pencil";
  if (k === "e") return "eraser";
  if (k === "g") return "bucket";
  if (k === "i") return "eyedropper";
  return null;
}