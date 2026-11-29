import { PRESET_SPRITE_H, PRESET_SPRITE_W } from "../sfx/presetSprites";

function fitIntegerScale(native: number, chrome: number, limitPx: number): number {
  if (native <= 0 || chrome <= 0 || limitPx <= 0) return 1;
  const unit = native * chrome;
  const scale = Math.floor(limitPx / unit);
  return Math.max(1, scale);
}

const PIANO_KEY_COUNT = 25;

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
  const chainReserve = 200 * chrome;
  const topGaps = 4 * keyGap;
  const lcdMin = 40 * chrome;
  const lcdMax = Math.max(lcdMin, innerW - transportW - chainReserve - topGaps - 96 * chrome);

  const bodyEl = body ?? machine.querySelector<HTMLElement>(".beast2d-music-body");
  const bodyH = bodyEl?.clientHeight ?? 0;
  const minKeyH = 20 * chrome;
  const pianoKeyH = bodyH > 0 ? Math.max(minKeyH, Math.floor(bodyH / PIANO_KEY_COUNT)) : minKeyH;

  machine.style.setProperty("--music-key-scale", String(keyScale));
  machine.style.setProperty("--music-key-w", `${keyW}px`);
  machine.style.setProperty("--music-key-h", `${keyH}px`);
  machine.style.setProperty("--music-lcd-max-w", `${lcdMax}px`);
  machine.style.setProperty("--music-piano-key-h", `${pianoKeyH}px`);
}