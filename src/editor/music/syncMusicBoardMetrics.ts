import { PRESET_SPRITE_H, PRESET_SPRITE_W } from "../sfx/presetSprites";

function fitIntegerScale(native: number, chrome: number, limitPx: number): number {
  if (native <= 0 || chrome <= 0 || limitPx <= 0) return 1;
  const unit = native * chrome;
  const scale = Math.floor(limitPx / unit);
  return Math.max(1, scale);
}

const PIANO_KEY_COUNT = 25;
const CHAIN_BUTTON_COUNT = 9;
const TRACKER_NOTE_GLYPHS = 4;

/** Reuse SFX key sizing for MUSIC controls (--music-key-* mirrors --sfx-key-*). */
export function syncMusicBoardMetrics(machine: HTMLElement, body?: HTMLElement): void {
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
  const bounceW = 64 * chrome;
  const songLabelW = 26 * chrome;
  const topGaps = 5 * keyGap;
  const lcdMin = 32 * chrome;
  const chainBarGaps = CHAIN_BUTTON_COUNT * 2 * chrome;

  const leftover = innerW - transportW - tempoW - patW - bounceW - topGaps - lcdMin;
  const chainBarMax = Math.max(0, leftover);
  let chainBtnW =
    chainBarMax > songLabelW + chainBarGaps
      ? Math.floor((chainBarMax - songLabelW - chainBarGaps) / CHAIN_BUTTON_COUNT)
      : 6;
  chainBtnW = Math.max(6, chainBtnW);

  const chainUsed = songLabelW + chainBarGaps + chainBtnW * CHAIN_BUTTON_COUNT;
  const lcdMax = Math.max(lcdMin, innerW - transportW - tempoW - patW - bounceW - topGaps - chainUsed);

  const bodyEl = body ?? machine.querySelector<HTMLElement>(".beast2d-music-body");
  const workspace = bodyEl?.querySelector<HTMLElement>(".beast2d-music-workspace");
  const wsW = workspace?.clientWidth ?? 0;
  const stepCol = 24 * chrome + 2 * chrome;
  const colGap = 2 * chrome;
  const colsW = wsW > stepCol ? wsW - stepCol - colGap : 0;
  const colW = colsW > 0 ? (colsW - 3 * colGap) / 4 : 0;
  const cellChrome = 2 * (1 * chrome + 1 * chrome);
  const cellInner = Math.max(0, colW - cellChrome);
  const cellFont =
    cellInner > 0
      ? Math.max(6, Math.min(11, Math.floor(cellInner / (TRACKER_NOTE_GLYPHS * 0.62))))
      : 9;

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
  machine.style.setProperty("--music-chain-btn-w", `${chainBtnW}px`);
  machine.style.setProperty("--music-cell-font-size", `${cellFont}px`);
  machine.style.setProperty("--music-piano-octave-font-size", `${octaveFont}px`);
}