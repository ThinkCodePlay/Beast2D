import { fitMapZoom, fitSheetTileZoom } from "./mapModel";
import type { SpriteGridSize } from "../sprite/spriteModel";

export function stageInnerSize(stage: HTMLElement): { w: number; h: number } {
  const cs = getComputedStyle(stage);
  const pl = Number.parseFloat(cs.paddingLeft) || 0;
  const pr = Number.parseFloat(cs.paddingRight) || 0;
  const pt = Number.parseFloat(cs.paddingTop) || 0;
  const pb = Number.parseFloat(cs.paddingBottom) || 0;
  const innerW = Math.max(0, stage.clientWidth - pl - pr);
  const innerH = Math.max(0, stage.clientHeight - pt - pb);
  return { w: innerW, h: innerH };
}

export function measureMapFitZoom(mapStage: HTMLElement): number {
  const { w, h } = stageInnerSize(mapStage);
  return fitMapZoom(w, h);
}

export function measureSheetTileZoom(
  sheetStage: HTMLElement,
  sheetSize: SpriteGridSize,
): number {
  const { w, h } = stageInnerSize(sheetStage);
  return fitSheetTileZoom(w, h, sheetSize);
}