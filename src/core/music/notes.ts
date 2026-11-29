import type { MusicChannelId } from "./channels";
import { NOTE_MIN } from "./channels";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

/** Tracker note index 1 = MIDI 48 (C-3). */
export function noteToSemitone(note: number): number {
  if (note < NOTE_MIN) return 0;
  return 47 + note;
}

export function semitoneToNote(semitone: number): number {
  return semitone - 47;
}

export function formatTrackerNote(note: number, channel: MusicChannelId): string {
  if (channel === "noise") return note >= 1 ? "D-#1" : "--";
  if (note < NOTE_MIN) return "--";
  const semitone = noteToSemitone(note);
  const name = NOTE_NAMES[semitone % 12] ?? "C";
  const octave = Math.floor(semitone / 12) - 1;
  return `${name}-${octave}`;
}

/** Vertical piano: C-5 (top) through C-3 (bottom), inclusive. */
export const PIANO_SEMITONES_HIGH = 72;
export const PIANO_SEMITONES_LOW = 48;

export function pianoKeyLabel(semitone: number): string {
  const name = NOTE_NAMES[semitone % 12] ?? "C";
  const octave = Math.floor(semitone / 12) - 1;
  if (semitone % 12 === 0) return `C${octave}`;
  return name;
}

export function isBlackKey(semitone: number): boolean {
  const n = semitone % 12;
  return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
}