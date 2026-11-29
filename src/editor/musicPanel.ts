import { MUSIC_CHANNELS, MUSIC_STEPS } from "../core/music/channels";
import { getMusicSong, subscribeMusicSong, updateMusicSong } from "../core/music/bank";
import { bounceMusicWav, musicPlayhead, playMusicPreview, stopMusic } from "../core/music/preview";
import { buildMusicChain } from "./music/buildMusicChain";
import { buildMusicGrid } from "./music/buildMusicGrid";
import { buildMusicHeader } from "./music/buildMusicHeader";
import { syncMusicBoardMetrics } from "./music/syncMusicBoardMetrics";

export type MusicDisk = {
  machine: HTMLElement;
  setLive: (on: boolean) => void;
  repaintChrome: () => void;
  handleKey: (event: KeyboardEvent) => boolean;
  getBouncedWavBase64: () => Promise<string | null>;
};

export function mountMusicDisk(): MusicDisk {
  let selectedPattern = 0;
  let selectedChainSlot = 0;
  let lastBounceBase64: string | null = null;

  const machine = document.createElement("section");
  machine.className = "beast2d-music";
  machine.setAttribute("aria-label", "MUSIC");

  const header = buildMusicHeader();
  const gridUi = buildMusicGrid();
  const chainUi = buildMusicChain(
    (index) => {
      selectedPattern = index;
      paint();
    },
    (index) => {
      selectedChainSlot = index;
      paint();
    },
    () => {
      updateMusicSong((song) => {
        song.chain.push(selectedPattern);
      });
    },
  );

  machine.append(header.top, chainUi.chainBar, gridUi.grid);

  function paint(): void {
    const song = getMusicSong();
    if (document.activeElement !== header.nameInput) {
      header.nameInput.value = song.name;
    }
    header.loopButton.classList.toggle("is-selected", song.loop);
    header.tempoReadout.textContent = String(song.tempo);
    syncMusicBoardMetrics(machine);

    const pattern = song.patterns[selectedPattern];
    if (pattern) {
      for (const channel of MUSIC_CHANNELS) {
        const row = pattern.channels[channel];
        for (let step = 0; step < MUSIC_STEPS; step += 1) {
          const cell = gridUi.cells.get(`${channel}:${step}`);
          if (!cell) continue;
          const note = row[step] ?? 0;
          cell.classList.toggle("is-on", note > 0);
          cell.dataset.note = String(note);
          cell.textContent = note > 0 ? String(note) : "";
        }
      }
    }

    chainUi.patternButtons.forEach((btn, index) => {
      btn.classList.toggle("is-selected", index === selectedPattern);
      btn.hidden = index >= song.patterns.length;
    });

    chainUi.chainSlots.forEach((btn, index) => {
      const patternIndex = song.chain[index];
      const active = index < song.chain.length;
      btn.hidden = !active && index > song.chain.length;
      if (active) {
        btn.textContent = `P${patternIndex ?? 0}`;
        btn.classList.toggle("is-selected", index === selectedChainSlot);
      }
    });

    paintPlayhead();
  }

  function paintPlayhead(): void {
    const head = musicPlayhead();
    if (!head) {
      gridUi.playhead.classList.remove("is-on");
      gridUi.cells.forEach((cell) => cell.classList.remove("is-playing-step"));
      return;
    }
    gridUi.playhead.classList.add("is-on");
    gridUi.playhead.style.left = `${((head.patternStep + 0.5) / MUSIC_STEPS) * 100}%`;
    gridUi.cells.forEach((cell, key) => {
      const step = Number(key.split(":")[1]);
      cell.classList.toggle("is-playing-step", step === head.patternStep);
    });
  }

  gridUi.bindCells((channel, step, next) => {
    updateMusicSong((song) => {
      const pattern = song.patterns[selectedPattern];
      if (!pattern) return;
      const id = channel as (typeof MUSIC_CHANNELS)[number];
      if (!MUSIC_CHANNELS.includes(id)) return;
      pattern.channels[id][step] = next;
    });
  });

  header.playButton.addEventListener("click", () => {
    void playMusicPreview();
  });
  header.stopButton.addEventListener("click", () => stopMusic());
  header.loopButton.addEventListener("click", () => {
    updateMusicSong((song) => {
      song.loop = !song.loop;
    });
  });
  header.tempoDown.addEventListener("click", () => {
    updateMusicSong((song) => {
      song.tempo = Math.max(60, song.tempo - 5);
    });
  });
  header.tempoUp.addEventListener("click", () => {
    updateMusicSong((song) => {
      song.tempo = Math.min(200, song.tempo + 5);
    });
  });
  header.nameInput.addEventListener("input", () => {
    const value = header.nameInput.value.slice(0, 16);
    updateMusicSong((song) => {
      song.name = value;
    });
  });
  header.bounceButton.addEventListener("click", () => {
    void (async () => {
      const song = getMusicSong();
      const bytes = await bounceMusicWav(song);
      const { wavToBase64 } = await import("../core/music/wav");
      lastBounceBase64 = wavToBase64(bytes);
      header.bounceButton.classList.add("is-selected");
      window.setTimeout(() => header.bounceButton.classList.remove("is-selected"), 400);
    })();
  });

  let frame = 0;
  const loop = () => {
    frame = requestAnimationFrame(loop);
    paintPlayhead();
  };

  subscribeMusicSong(paint);
  const layoutObserver = new ResizeObserver(() => {
    syncMusicBoardMetrics(machine);
    paint();
  });
  layoutObserver.observe(machine);
  if (machine.parentElement) layoutObserver.observe(machine.parentElement);
  paint();

  return {
    machine,
    setLive(on) {
      if (on && frame === 0) frame = requestAnimationFrame(loop);
      if (!on && frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
        stopMusic();
      }
    },
    repaintChrome() {
      paint();
    },
    handleKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return false;
      if (event.key === " " || event.key === "Spacebar") {
        void playMusicPreview();
        return true;
      }
      if (event.key === "ArrowUp") {
        selectedPattern = Math.max(0, selectedPattern - 1);
        paint();
        return true;
      }
      if (event.key === "ArrowDown") {
        const song = getMusicSong();
        selectedPattern = Math.min(song.patterns.length - 1, selectedPattern + 1);
        paint();
        return true;
      }
      return false;
    },
    async getBouncedWavBase64() {
      if (lastBounceBase64) return lastBounceBase64;
      const bytes = await bounceMusicWav(getMusicSong());
      const { wavToBase64 } = await import("../core/music/wav");
      lastBounceBase64 = wavToBase64(bytes);
      return lastBounceBase64;
    },
  };
}