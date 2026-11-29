import { MUSIC_CHANNELS, MUSIC_STEPS, NOTE_MIN } from "./channels";
import type { MusicPattern, MusicSong } from "./types";

function emptySteps(): number[] {
  return Array.from({ length: MUSIC_STEPS }, () => 0);
}

export function emptyPattern(): MusicPattern {
  const channels = {} as MusicPattern["channels"];
  for (const id of MUSIC_CHANNELS) {
    channels[id] = emptySteps();
  }
  return { channels };
}

/** One pattern with a short demo phrase for first-time open. */
export function demoPattern(): MusicPattern {
  const pattern = emptyPattern();
  const row = pattern.channels.sq1;
  const notes = [NOTE_MIN, 0, NOTE_MIN + 4, 0, NOTE_MIN + 7, 0, NOTE_MIN + 4, 0];
  for (let index = 0; index < notes.length; index += 1) {
    row[index] = notes[index] ?? 0;
  }
  pattern.channels.noise[4] = 1;
  pattern.channels.noise[12] = 1;
  return pattern;
}

export function createDefaultMusicSong(): MusicSong {
  return {
    version: 1,
    name: "theme",
    tempo: 120,
    loop: true,
    patterns: [demoPattern(), emptyPattern(), emptyPattern(), emptyPattern()],
    chain: [0, 0],
  };
}