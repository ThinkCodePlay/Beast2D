import { MUSIC_CHANNELS, MUSIC_STEPS, type MusicChannelId } from "../core/music/channels";
import { formatTrackerNote, noteToSemitone } from "../core/music/notes";
import { getMusicSong, subscribeMusicSong, updateMusicSong } from "../core/music/bank";
import {
  bounceMusicWav,
  musicPlayhead,
  playMusicPreview,
  stopMusic,
} from "../core/music/preview";
import { buildMusicChain } from "./music/buildMusicChain";
import { buildMusicGrid } from "./music/buildMusicGrid";
import { buildMusicHeader } from "./music/buildMusicHeader";
import { buildMusicPiano } from "./music/buildMusicPiano";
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
  let selectedChannel: MusicChannelId = "sq1";
  let selectedStep = 0;
  let lastBounceBase64: string | null = null;
  let playing = false;

  const machine = document.createElement("section");
  machine.className = "beast2d-music";
  machine.setAttribute("aria-label", "MUSIC");

  const header = buildMusicHeader();
  const pianoUi = buildMusicPiano();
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

  const body = document.createElement("div");
  body.className = "beast2d-music-body";
  body.append(pianoUi.piano, gridUi.workspace);
  machine.append(header.top, body, chainUi.chainBar);

  function setSelection(channel: MusicChannelId, step: number): void {
    selectedChannel = channel;
    selectedStep = step;
    paint();
  }

  function paint(): void {
    const song = getMusicSong();
    if (document.activeElement !== header.nameInput) {
      header.nameInput.value = song.name;
    }
    header.loopButton.classList.toggle("is-selected", song.loop);
    header.tempoReadout.textContent = String(song.tempo);
    header.patReadout.textContent = String(selectedPattern).padStart(2, "0");
    syncMusicBoardMetrics(machine);

    const pattern = song.patterns[selectedPattern];
    const head = musicPlayhead();
    const playingNow = head !== null;
    const playRow = head?.patternStep ?? -1;

    if (pattern) {
      for (const channel of MUSIC_CHANNELS) {
        const row = pattern.channels[channel];
        for (let step = 0; step < MUSIC_STEPS; step += 1) {
          const cell = gridUi.cells.get(`${channel}:${step}`);
          if (!cell) continue;
          const note = row[step] ?? 0;
          const selected = channel === selectedChannel && step === selectedStep;
          cell.classList.toggle("is-on", note > 0);
          cell.classList.toggle("is-selected", selected);
          cell.dataset.note = String(note);
          cell.textContent = formatTrackerNote(note, channel);
        }
      }
    }

    gridUi.stepRows.forEach((row, step) => {
      row.classList.toggle("is-playing-row", playingNow && step === playRow);
      row.classList.toggle("is-selected-row", !playingNow && step === selectedStep);
    });

    const selectedNote = pattern?.channels[selectedChannel][selectedStep] ?? 0;
    const activeSemitone = selectedNote > 0 ? noteToSemitone(selectedNote) : null;
    pianoUi.setActiveSemitone(activeSemitone);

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
  }

  gridUi.bindCells(
    (channel, step) => setSelection(channel, step),
    (channel, step) => {
      updateMusicSong((song) => {
        const pattern = song.patterns[selectedPattern];
        if (!pattern) return;
        pattern.channels[channel][step] = 0;
      });
      setSelection(channel, step);
    },
  );

  pianoUi.bindKeys((noteIndex) => {
    updateMusicSong((song) => {
      const pattern = song.patterns[selectedPattern];
      if (!pattern) return;
      if (selectedChannel === "noise") {
        pattern.channels.noise[selectedStep] = 1;
        return;
      }
      pattern.channels[selectedChannel][selectedStep] = noteIndex;
    });
  });

  const stopPlayheadLoop = () => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
  };

  const startPlayheadLoop = () => {
    if (frame !== 0) return;
    const tick = () => {
      if (!musicPlayhead()) {
        playing = false;
        stopPlayheadLoop();
        paint();
        return;
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (playing || musicPlayhead()) {
      stopMusic();
      playing = false;
      stopPlayheadLoop();
      paint();
      return;
    }
    void playMusicPreview().then(() => {
      playing = true;
      startPlayheadLoop();
      paint();
    });
  };

  header.playButton.addEventListener("click", () => togglePlay());
  header.stopButton.addEventListener("click", () => {
    stopMusic();
    playing = false;
    stopPlayheadLoop();
    paint();
  });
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
  header.patDown.addEventListener("click", () => {
    selectedPattern = Math.max(0, selectedPattern - 1);
    paint();
  });
  header.patUp.addEventListener("click", () => {
    const song = getMusicSong();
    selectedPattern = Math.min(song.patterns.length - 1, selectedPattern + 1);
    paint();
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
      if (!on) {
        stopPlayheadLoop();
        stopMusic();
        playing = false;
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
        togglePlay();
        return true;
      }
      if (event.key === "ArrowUp") {
        selectedStep = Math.max(0, selectedStep - 1);
        paint();
        return true;
      }
      if (event.key === "ArrowDown") {
        selectedStep = Math.min(MUSIC_STEPS - 1, selectedStep + 1);
        paint();
        return true;
      }
      if (event.key === "ArrowLeft") {
        const idx = MUSIC_CHANNELS.indexOf(selectedChannel);
        selectedChannel = MUSIC_CHANNELS[Math.max(0, idx - 1)] ?? selectedChannel;
        paint();
        return true;
      }
      if (event.key === "ArrowRight") {
        const idx = MUSIC_CHANNELS.indexOf(selectedChannel);
        selectedChannel = MUSIC_CHANNELS[Math.min(MUSIC_CHANNELS.length - 1, idx + 1)] ?? selectedChannel;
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