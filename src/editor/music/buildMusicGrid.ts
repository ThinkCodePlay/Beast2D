import { CHANNEL_LABELS, MUSIC_CHANNELS, MUSIC_STEPS, cycleNote } from "../../core/music/channels";
import { el } from "../sfx/buildDom";

export type MusicGridUi = {
  grid: HTMLElement;
  playhead: HTMLElement;
  cells: Map<string, HTMLButtonElement>;
  bindCells: (onCell: (channel: string, step: number, next: number) => void) => void;
};

export function buildMusicGrid(): MusicGridUi {
  const grid = el("div", "beast2d-music-grid");
  const playhead = el("div", "beast2d-music-playhead");
  grid.append(playhead);

  const cells = new Map<string, HTMLButtonElement>();
  for (const channel of MUSIC_CHANNELS) {
    const row = el("div", "beast2d-music-row");
    const label = el("span", "beast2d-music-row-label", CHANNEL_LABELS[channel]);
    row.append(label);
    const steps = el("div", "beast2d-music-steps");
    for (let step = 0; step < MUSIC_STEPS; step += 1) {
      const cell = el("button", "beast2d-music-cell") as HTMLButtonElement;
      cell.type = "button";
      cell.dataset.channel = channel;
      cell.dataset.step = String(step);
      cell.setAttribute("aria-label", `${CHANNEL_LABELS[channel]} step ${step + 1}`);
      steps.append(cell);
      cells.set(`${channel}:${step}`, cell);
    }
    row.append(steps);
    grid.append(row);
  }

  return {
    grid,
    playhead,
    cells,
    bindCells(onCell) {
      for (const [key, button] of cells) {
        button.addEventListener("click", () => {
          const [channel, stepText] = key.split(":");
          const step = Number(stepText);
          if (!channel || !Number.isFinite(step)) return;
          const current = button.classList.contains("is-on")
            ? Number(button.dataset.note ?? "1")
            : 0;
          const next = cycleNote(current);
          button.dataset.note = String(next);
          onCell(channel, step, next);
        });
      }
    },
  };
}