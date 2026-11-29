import type { SpriteGridSize } from "../sprite/spriteModel";
import {
  MAP_COLS,
  MAP_ROWS,
  TILE_PX,
  tileGridDim,
  type MapDoc,
} from "./mapModel";

export function paintSheetPreview(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource | null,
  sheetSize: SpriteGridSize | null,
  selectedTile: number,
  tileZoom: number,
): void {
  const gridDim = sheetSize ? tileGridDim(sheetSize) : 1;
  const px = Math.max(1, Math.round(tileZoom));
  const w = gridDim * TILE_PX * px;
  const h = gridDim * TILE_PX * px;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < gridDim; y += 1) {
    for (let x = 0; x < gridDim; x += 1) {
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = checker ? "#3b2e3f" : "#2a2130";
      ctx.fillRect(x * TILE_PX * px, y * TILE_PX * px, TILE_PX * px, TILE_PX * px);
    }
  }

  if (image && sheetSize) {
    for (let ty = 0; ty < gridDim; ty += 1) {
      for (let tx = 0; tx < gridDim; tx += 1) {
        ctx.drawImage(
          image,
          tx * TILE_PX,
          ty * TILE_PX,
          TILE_PX,
          TILE_PX,
          tx * TILE_PX * px,
          ty * TILE_PX * px,
          TILE_PX * px,
          TILE_PX * px,
        );
      }
    }
  }

  if (px >= 2) {
    ctx.strokeStyle = "rgba(31, 20, 36, 0.45)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridDim; i += 1) {
      const p = i * TILE_PX * px + 0.5;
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

  if (selectedTile > 0) {
    const sheetCell = selectedTile - 1;
    const selX = sheetCell % gridDim;
    const selY = Math.floor(sheetCell / gridDim);
    ctx.strokeStyle = "#f1c766";
    ctx.lineWidth = Math.max(1, px);
    ctx.strokeRect(
      selX * TILE_PX * px + 0.5,
      selY * TILE_PX * px + 0.5,
      TILE_PX * px - 1,
      TILE_PX * px - 1,
    );
  }
}

export function paintMapPreview(
  canvas: HTMLCanvasElement,
  doc: MapDoc,
  image: CanvasImageSource | null,
  sheetSize: SpriteGridSize | null,
  zoom: number,
): void {
  const px = Math.max(1, Math.round(zoom));
  const w = MAP_COLS * TILE_PX * px;
  const h = MAP_ROWS * TILE_PX * px;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const gridDim = sheetSize ? tileGridDim(sheetSize) : 1;

  for (let y = 0; y < MAP_ROWS; y += 1) {
    for (let x = 0; x < MAP_COLS; x += 1) {
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = checker ? "#3b2e3f" : "#2a2130";
      ctx.fillRect(x * TILE_PX * px, y * TILE_PX * px, TILE_PX * px, TILE_PX * px);
    }
  }

  if (image && sheetSize) {
    for (let y = 0; y < MAP_ROWS; y += 1) {
      for (let x = 0; x < MAP_COLS; x += 1) {
        const tile = doc.cells[y * MAP_COLS + x]!;
        if (tile === 0) continue;
        const sheetCell = tile - 1;
        const tx = sheetCell % gridDim;
        const ty = Math.floor(sheetCell / gridDim);
        ctx.drawImage(
          image,
          tx * TILE_PX,
          ty * TILE_PX,
          TILE_PX,
          TILE_PX,
          x * TILE_PX * px,
          y * TILE_PX * px,
          TILE_PX * px,
          TILE_PX * px,
        );
      }
    }
  }

  ctx.strokeStyle = "rgba(31, 20, 36, 0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= MAP_COLS; i += 1) {
    const p = i * TILE_PX * px + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, h);
    ctx.stroke();
  }
  for (let i = 0; i <= MAP_ROWS; i += 1) {
    const p = i * TILE_PX * px + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(w, p);
    ctx.stroke();
  }
}