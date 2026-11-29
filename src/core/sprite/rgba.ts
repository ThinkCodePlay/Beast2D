import { BEAST2D16_LIST } from "../ui/palette";

/** Build RGBA from per-cell palette indices (row-major). `-1` = transparent. */
export function indicesToRgba(
  width: number,
  height: number,
  cells: Int8Array,
  paletteRgb: readonly number[] = BEAST2D16_LIST,
): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < cells.length; i += 1) {
    const idx = cells[i]!;
    const o = i * 4;
    if (idx < 0) {
      rgba[o] = 0;
      rgba[o + 1] = 0;
      rgba[o + 2] = 0;
      rgba[o + 3] = 0;
    } else {
      const c = paletteRgb[idx] ?? paletteRgb[0]!;
      rgba[o] = (c >> 16) & 255;
      rgba[o + 1] = (c >> 8) & 255;
      rgba[o + 2] = c & 255;
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

/** Squared RGB distance to nearest palette index (opaque pixels only). */
export function nearestPaletteIndex(r: number, g: number, b: number, alpha: number): number {
  if (alpha < 128) return -1;
  let best = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < BEAST2D16_LIST.length; i += 1) {
    const c = BEAST2D16_LIST[i]!;
    const dr = r - ((c >> 16) & 255);
    const dg = g - ((c >> 8) & 255);
    const db = b - (c & 255);
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}