import { PRESET_SPRITE_H, PRESET_SPRITE_W } from "../sfx/presetSprites";

function fitIntegerScale(native: number, chrome: number, limitPx: number): number {
  if (native <= 0 || chrome <= 0 || limitPx <= 0) return 1;
  const unit = native * chrome;
  const scale = Math.floor(limitPx / unit);
  return Math.max(1, scale);
}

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
  const chainSlotCount = 9;
  const topGaps = 6 * keyGap;
  const lcdMin = 32 * chrome;
  const chainBudget = Math.max(
    chainSlotCount * 18 * chrome,
    innerW - transportW - tempoW - patW - bounceW - lcdMin - topGaps - songLabelW,
  );
  const chainBtnW = Math.max(16 * chrome, Math.floor((chainBudget - songLabelW) / chainSlotCount));

  const lcdMax = Math.max(lcdMin, innerW - transportW - tempoW - patW - bounceW - chainBudget - topGaps);

  const bodyEl = body ?? machine.querySelector<HTMLElement>(".beast2d-music-body");
  const workspace = bodyEl?.querySelector<HTMLElement>(".beast2d-music-workspace");
  const wsW = workspace?.clientWidth ?? 0;
  const stepCol = 24 * chrome + 2 * chrome;
  const colGap = 2 * chrome;
  const colsW = wsW > stepCol ? wsW - stepCol - colGap : 0;
  const colW = colsW > 0 ? (colsW - 3 * colGap) / 4 : 0;
  const cellFont = colW > 0 ? Math.max(7, Math.min(10, Math.floor(colW / 3.5))) : 9;

  machine.style.setProperty("--music-key-scale", String(keyScale));
  machine.style.setProperty("--music-key-w", `${keyW}px`);
  machine.style.setProperty("--music-key-h", `${keyH}px`);
  machine.style.setProperty("--music-lcd-max-w", `${lcdMax}px`);
  machine.style.setProperty("--music-chain-btn-w", `${chainBtnW}px`);
  machine.style.setProperty("--music-cell-font-size", `${cellFont}`);
}