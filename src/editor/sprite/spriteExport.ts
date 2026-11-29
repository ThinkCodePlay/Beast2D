import { BEAST2D16_LIST } from "../../core/ui/palette";
import { indicesToRgba } from "../../core/sprite/rgba";
import { hex } from "../sfxPixelArt";
import type { SpriteDoc } from "./spriteModel";

export function paintSpritePreview(
  canvas: HTMLCanvasElement,
  doc: SpriteDoc,
  zoom: number,
  showGrid: boolean,
): void {
  const px = Math.max(1, Math.round(zoom));
  const w = doc.size * px;
  const h = doc.size * px;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  if (showGrid) {
    for (let y = 0; y < doc.size; y += 1) {
      for (let x = 0; x < doc.size; x += 1) {
        const checker = (x + y) % 2 === 0;
        ctx.fillStyle = checker ? "#3b2e3f" : "#2a2130";
        ctx.fillRect(x * px, y * px, px, px);
      }
    }
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  for (let y = 0; y < doc.size; y += 1) {
    for (let x = 0; x < doc.size; x += 1) {
      const idx = doc.cells[y * doc.size + x]!;
      if (idx < 0) continue;
      const rgb = BEAST2D16_LIST[idx] ?? 0;
      ctx.fillStyle = hex(rgb);
      ctx.fillRect(x * px, y * px, px, px);
    }
  }

  if (showGrid && px >= 4) {
    ctx.strokeStyle = "rgba(31, 20, 36, 0.35)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= doc.size; i += 1) {
      const p = i * px + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
  }
}

export async function docToPngBase64(doc: SpriteDoc): Promise<string> {
  const rgba = indicesToRgba(doc.size, doc.size, doc.cells);
  const canvas = document.createElement("canvas");
  canvas.width = doc.size;
  canvas.height = doc.size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const imageData = new ImageData(new Uint8ClampedArray(rgba), doc.size, doc.size);
  ctx.putImageData(imageData, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("png encode failed");
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}