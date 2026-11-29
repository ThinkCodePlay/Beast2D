import {
  CHANNEL_COLUMN_CLASS,
  CHANNEL_LABELS,
  MUSIC_CHANNELS,
  MUSIC_STEPS,
  type MusicChannelId,
} from "../../core/music/channels";
import { el } from "../sfx/buildDom";

export type MusicGridUi = {
  workspace: HTMLElement;
  tracker: HTMLElement;
  headerCols: HTMLElement;
  stepRows: HTMLElement[];
  cells: Map<string, HTMLButtonElement>;
  bindCells: (
    onSelect: (channel: MusicChannelId, step: number) => void,
    onClear: (channel: MusicChannelId, step: number) => void,
  ) => void;
};

export function buildMusicGrid(): MusicGridUi {
  const workspace = el("div", "beast2d-music-workspace");
  const tracker = el("div", "beast2d-music-tracker");

  const headerRow = el("div", "beast2d-music-tracker-head");
  headerRow.append(el("span", "beast2d-music-step-label", ""));
  const headerCols = el("div", "beast2d-music-tracker-cols");
  for (const channel of MUSIC_CHANNELS) {
    const col = el("span", `beast2d-music-col-head ${CHANNEL_COLUMN_CLASS[channel]}`, CHANNEL_LABELS[channel]);
    headerCols.append(col);
  }
  headerRow.append(headerCols);
  tracker.append(headerRow);

  const cells = new Map<string, HTMLButtonElement>();
  const stepRows: HTMLElement[] = [];

  for (let step = 0; step < MUSIC_STEPS; step += 1) {
    const row = el("div", "beast2d-music-tracker-row");
    row.dataset.step = String(step);
    row.append(el("span", "beast2d-music-step-label", String(step).padStart(2, "0")));
    const cols = el("div", "beast2d-music-tracker-cols");
    for (const channel of MUSIC_CHANNELS) {
      const cell = el("button", `beast2d-music-cell ${CHANNEL_COLUMN_CLASS[channel]}`) as HTMLButtonElement;
      cell.type = "button";
      cell.dataset.channel = channel;
      cell.dataset.step = String(step);
      cell.textContent = "--";
      cols.append(cell);
      cells.set(`${channel}:${step}`, cell);
    }
    row.append(cols);
    tracker.append(row);
    stepRows.push(row);
  }

  workspace.append(tracker);

  return {
    workspace,
    tracker,
    headerCols,
    stepRows,
    cells,
    bindCells(onSelect, onClear) {
      for (const [key, button] of cells) {
        button.addEventListener("click", () => {
          const [channel, stepText] = key.split(":");
          const step = Number(stepText);
          if (!channel || !Number.isFinite(step)) return;
          const note = Number(button.dataset.note ?? "0");
          if (button.classList.contains("is-selected") && note > 0) {
            onClear(channel as MusicChannelId, step);
            return;
          }
          onSelect(channel as MusicChannelId, step);
        });
      }
    },
  };
}