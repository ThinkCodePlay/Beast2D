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
const TRACKER_NOTE_GLYPHS = 4;
const NOTE_SAMPLES = ["D-#1", "C-5"] as const;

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

function trackerCellFontSize(cellInnerPx: number): number {
  if (cellInnerPx <= 0) return 9;
  let size = Math.floor(cellInnerPx / TRACKER_NOTE_GLYPHS);
  while (size > 0 && widestNoteAdvance(size) > cellInnerPx) size -= 1;
  if (size === 0) size = 1;
  return size;
}

function topBarWidth(el: HTMLElement | null, fallback: number): number {
  const w = el?.offsetWidth ?? 0;
  return w > 0 ? w : fallback;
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

  const transportEst = 3 * keyW + 2 * keyGap;
  const tempoEst = 3 * keyW + 3 * keyGap + 28 * chrome;
  const patEst = 3 * keyW + 3 * keyGap + 28 * chrome;
  const bounceEst = 64 * chrome;
  const songLabelFull = 26 * chrome;
  const chainBarGaps = CHAIN_BAR_GAPS * 2 * chrome;
  const topGaps = 5 * keyGap;

  const top = machine.querySelector<HTMLElement>(".beast2d-music-top");
  const transportW = topBarWidth(top?.querySelector(".beast2d-sfx-transport") ?? null, transportEst);
  const tempoW = topBarWidth(top?.querySelector(".beast2d-music-tempo") ?? null, tempoEst);
  const patW = topBarWidth(top?.querySelector(".beast2d-music-pat") ?? null, patEst);
  const bounceW = topBarWidth(top?.querySelector(".beast2d-music-bounce") ?? null, bounceEst);

  const fixedCore = transportW + tempoW + patW + bounceW + topGaps;

  const preferredChainBtn = Math.floor(keyW * 0.72);
  const preferredChainTotal = CHAIN_BUTTON_COUNT * preferredChainBtn;

  let songLabelW = songLabelFull;
  let remaining = innerW - fixedCore - songLabelW - chainBarGaps;
  let lcdMax = remaining - preferredChainTotal;
  let chainBtnW = preferredChainBtn;

  if (lcdMax < 0) {
    lcdMax = 0;
    chainBtnW = remaining > 0 ? Math.floor(remaining / CHAIN_BUTTON_COUNT) : 0;
    if (preferredChainTotal > remaining) {
      songLabelW = 0;
      remaining = innerW - fixedCore - chainBarGaps;
      chainBtnW = remaining > 0 ? Math.floor(remaining / CHAIN_BUTTON_COUNT) : 0;
    }
  }

  machine.classList.add("beast2d-music-top-contained");

  const bodyEl = body ?? machine.querySelector<HTMLElement>(".beast2d-music-body");
  const workspace = bodyEl?.querySelector<HTMLElement>(".beast2d-music-workspace");
  const wsW = workspace?.clientWidth ?? 0;
  const stepCol = 24 * chrome + 2 * chrome;
  const colGap = 2 * chrome;
  const colsW = wsW > stepCol ? wsW - stepCol - colGap : 0;
  const colW = colsW > 0 ? (colsW - 3 * colGap) / 4 : 0;
  const cellChrome = 2 * (1 * chrome + 1 * chrome);
  const cellInner = Math.max(0, colW - cellChrome);
  const cellFont = trackerCellFontSize(cellInner);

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
  machine.style.setProperty("--music-lcd-max-w", `${lcdMax}px`);
  machine.style.setProperty("--music-song-label-w", `${songLabelW}px`);
  machine.style.setProperty("--music-chain-btn-w", `${chainBtnW}px`);
  machine.style.setProperty("--music-cell-font-size", `${cellFont}px`);
  machine.style.setProperty("--music-piano-octave-font-size", `${octaveFont}px`);
}