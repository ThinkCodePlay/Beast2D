import {
  PIANO_SEMITONES_HIGH,
  PIANO_SEMITONES_LOW,
  isBlackKey,
  pianoKeyLabel,
  semitoneToNote,
} from "../../core/music/notes";
import { el, pressable } from "../sfx/buildDom";

export type MusicPianoUi = {
  piano: HTMLElement;
  bindKeys: (onPick: (noteIndex: number) => void) => void;
  setActiveSemitone: (semitone: number | null) => void;
};

export function buildMusicPiano(): MusicPianoUi {
  const piano = el("div", "beast2d-music-piano");
  const keys: { button: HTMLButtonElement; semitone: number }[] = [];

  for (let semitone = PIANO_SEMITONES_HIGH; semitone >= PIANO_SEMITONES_LOW; semitone -= 1) {
    const key = el("button", "beast2d-music-piano-key") as HTMLButtonElement;
    key.type = "button";
    const black = isBlackKey(semitone);
    key.classList.toggle("is-black", black);
    key.dataset.semitone = String(semitone);
    const label = pianoKeyLabel(semitone);
    if (semitone % 12 === 0) {
      const octave = el("span", "beast2d-music-piano-octave", label);
      key.append(octave);
    } else {
      key.setAttribute("aria-label", label);
    }
    pressable(key);
    piano.append(key);
    keys.push({ button: key, semitone });
  }

  return {
    piano,
    bindKeys(onPick) {
      for (const { button, semitone } of keys) {
        button.addEventListener("click", () => {
          onPick(semitoneToNote(semitone));
        });
      }
    },
    setActiveSemitone(semitone) {
      for (const { button, semitone: s } of keys) {
        button.classList.toggle("is-active", semitone !== null && s === semitone);
      }
    },
  };
}