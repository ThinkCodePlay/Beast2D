import { MUSIC_STEPS } from "../../core/music/channels";
import { PRESET_SPRITE_H, PRESET_SPRITE_W } from "../sfx/presetSprites";

function fitIntegerScale(native: number, chrome: number, limitPx: number): number {
  if (native <= 0 || chrome <= 0 || limitPx <= 0) return 1;
  const unit = native * chrome;
  const scale = Math.floor(limitPx / unit);
  return Math.max(1, scale);
}

const PIANO_KEY_COUNT = 25;
const CHAIN_BUTTON_COUNT = 9;
const CHAIN_BAR_GAPS = 9;
const SELECTED_INSET_PX = 1;
const TRACKER_NOTE_GLYPHS = 4;
const NOTE_SAMPLES = ["D-#1", "C-5"] as const;
const CELL_LINE_HEIGHT = 1;

let measureCanvas: HTMLCanvasElement | null = null;
const fontsResync = new WeakMap<HTMLElement, { body?: HTMLElement; hooked: boolean }>();

function widestNoteAdvance(fontSizePx: number): number {
  if (fontSizePx <= 0) return 0;
  if (!measureCanvas) measureCanvas = document.createElement("canvas");
  const ctx = measureCanvas.getContext("2d");
  if (!ctx) return fontSizePx * TRACKER_NOTE_GLYPHS;
  ctx.font = `${fontSizePx}px Monogram, ui-monospace, monospace`;
  let widest = 0;
  for (const sample of NOTE_SAMPLES) {
    widest = Math.max(widest, ctx.measureText(sample).width);
  }
  return widest;
}

function trackerCellFontSize(cellInnerPx: number, rowInnerPx: number): number {
  if (cellInnerPx <= 0 && rowInnerPx <= 0) return 9;
  let size =
    cellInnerPx > 0 ? Math.floor(cellInnerPx / TRACKER_NOTE_GLYPHS) : Math.floor(rowInnerPx / CELL_LINE_HEIGHT);
  while (size > 0) {
    if (cellInnerPx > 0 && widestNoteAdvance(size) > cellInnerPx) {
      size -= 1;
      continue;
    }
    if (rowInnerPx > 0 && size * CELL_LINE_HEIGHT > rowInnerPx + 0.5) {
      size -= 1;
      continue;
    }
    break;
  }
  if (size === 0) size = 1;
  return size;
}

function ensureFontsReadyResync(machine: HTMLElement, body?: HTMLElement): void {
  let entry = fontsResync.get(machine);
  if (!entry) {
    entry = { body, hooked: false };
    fontsResync.set(machine, entry);
  } else if (body) entry.body = body;
  if (entry.hooked) return;
  entry.hooked = true;
  void document.fonts.ready.then(() => {
    syncMusicBoardMetrics(machine, fontsResync.get(machine)?.body);
  });
}

function chainBarWidth(songLabelW: number, chainGap: number, chainBtnW: number): number {
  return songLabelW + CHAIN_BAR_GAPS * chainGap + CHAIN_BUTTON_COUNT * chainBtnW;
}

/** Reuse SFX key sizing for MUSIC controls (--music-key-* mirrors --sfx-key-*). */
export function syncMusicBoardMetrics(machine: HTMLElement, body?: HTMLElement): void {
  ensureFontsReadyResync(machine, body);

  const chrome =
    Number.parseInt(getComputedStyle(machine).getPropertyValue("--beast-scale"), 10) ||
    Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue("--beast-scale"), 10) ||
    1;

  const keyGap = 4 * chrome;
  const innerW = machine.clientWidth;
  const rowScale = (count: number) => {
    const gaps = (count - 1) * keyGap;
    const perKey = Math.floor((innerW - gaps) / count);
    return Math.min(
      fitIntegerScale(PRESET_SPRITE_W, chrome, perKey),
      fitIntegerScale(PRESET_SPRITE_H, chrome, perKey),
    );
  };
  const keyScale = Math.min(rowScale(6), rowScale(16), 2);
  const keyW = PRESET_SPRITE_W * keyScale * chrome;
  const keyH = PRESET_SPRITE_H * keyScale * chrome;

  const transportW = 3 * keyW + 2 * keyGap;
  const tempoW = 3 * keyW + 3 * keyGap + 28 * chrome;
  const patW = 3 * keyW + 3 * keyGap + 28 * chrome;
  const bounceW = keyW;
  const topGaps = 5 * keyGap;
  const fixedFour = transportW + tempoW + patW + bounceW + topGaps;

  const songLabelFull = 26 * chrome;
  const preferredChainBtn = Math.floor(keyW * 0.72);
  const defaultChainGap = 2 * chrome;

  let songLabelW = songLabelFull;
  let chainGap = defaultChainGap;
  let chainBtnW = preferredChainBtn;

  const room = innerW - fixedFour;
  let lcdMax = room - chainBarWidth(songLabelW, chainGap, chainBtnW);

  if (lcdMax < 0) {
    lcdMax = 0;
    let chainRoom = room - songLabelW - CHAIN_BAR_GAPS * chainGap;
    chainBtnW = chainRoom > 0 ? Math.floor(chainRoom / CHAIN_BUTTON_COUNT) : 0;
  }

  if (lcdMax === 0 && chainBarWidth(songLabelW, chainGap, chainBtnW) > room) {
    songLabelW = 0;
    const chainRoom = room - CHAIN_BAR_GAPS * chainGap;
    chainBtnW = chainRoom > 0 ? Math.floor(chainRoom / CHAIN_BUTTON_COUNT) : 0;
  }

  if (lcdMax === 0 && songLabelW === 0) {
    chainGap = 0;
    chainBtnW = 0;
  }

  const chainLayoutCollapsed = lcdMax === 0 && songLabelW === 0 && chainBtnW === 0;

  machine.classList.add("beast2d-music-top-contained");
  machine.classList.toggle("beast2d-music-chain-collapsed", chainLayoutCollapsed);
  machine.classList.toggle("beast2d-music-name-collapsed", lcdMax === 0);

  const bodyEl = body ?? machine.querySelector<HTMLElement>(".beast2d-music-body");
  const workspace = bodyEl?.querySelector<HTMLElement>(".beast2d-music-workspace");
  const tracker = bodyEl?.querySelector<HTMLElement>(".beast2d-music-tracker");
  const trackerHead = tracker?.querySelector<HTMLElement>(".beast2d-music-tracker-head");

  const wsW = workspace?.clientWidth ?? 0;
  const stepCol = 24 * chrome + 2 * chrome;
  const colGap = 2 * chrome;
  const colsW = wsW > stepCol ? wsW - stepCol - colGap : 0;
  const colW = colsW > 0 ? (colsW - 3 * colGap) / 4 : 0;

  const sampleRow = tracker?.querySelector<HTMLElement>(".beast2d-music-tracker-row");
  let rowH = sampleRow?.clientHeight ?? 0;
  if (rowH <= 0) {
    const trackerH = tracker?.clientHeight ?? 0;
    const headH = trackerHead?.clientHeight ?? 0;
    const rowGap = 1 * chrome;
    const rowArea = trackerH > headH ? trackerH - headH - MUSIC_STEPS * rowGap : 0;
    rowH = rowArea > 0 ? Math.floor(rowArea / MUSIC_STEPS) : 0;
  }
  const cellBorder = 1 * chrome;
  const cellPad = 0;
  const inset = SELECTED_INSET_PX * chrome;
  const textInnerW = Math.max(0, colW - 2 * (cellBorder + cellPad) - inset);
  const textInnerH = Math.max(0, rowH - 2 * (cellBorder + cellPad) - inset);
  const stepLabelFont = rowH > 0 ? Math.min(9 * chrome, Math.max(6, Math.floor(rowH * 0.6))) : 6;

  const cellFont = trackerCellFontSize(textInnerW, textInnerH);

  const bodyH = bodyEl?.clientHeight ?? 0;
  const pianoGap = 1 * chrome * (PIANO_KEY_COUNT - 1);
  const pianoPad = 2 * chrome * 2;
  const pianoBorder = 2 * chrome;
  const pianoKeyFit =
    bodyH > 0 ? (bodyH - pianoPad - pianoBorder - pianoGap) / PIANO_KEY_COUNT : 8 * chrome;
  const octaveFont = Math.max(5, Math.min(8 * chrome, Math.floor(pianoKeyFit * 0.72)));

  machine.style.setProperty("--music-key-scale", String(keyScale));
  machine.style.setProperty("--music-key-w", `${keyW}px`);
  machine.style.setProperty("--music-key-h", `${keyH}px`);
  machine.style.setProperty("--music-lcd-max-w", `${Math.max(0, lcdMax)}px`);
  machine.style.setProperty("--music-song-label-w", `${songLabelW}px`);
  machine.style.setProperty("--music-chain-gap", `${chainGap}px`);
  machine.style.setProperty("--music-chain-btn-w", `${chainBtnW}px`);
  machine.style.setProperty("--music-step-label-font-size", `${stepLabelFont}px`);
  machine.style.setProperty("--music-cell-font-size", `${cellFont}px`);
  machine.style.setProperty("--music-cell-inset", `${inset}px`);
  machine.style.setProperty("--music-piano-octave-font-size", `${octaveFont}px`);
}