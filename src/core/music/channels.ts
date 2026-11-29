export const MUSIC_STEPS = 16;
export const MAX_PATTERNS = 8;

export const MUSIC_CHANNELS = ["sq1", "sq2", "tri", "noise"] as const;
export type MusicChannelId = (typeof MUSIC_CHANNELS)[number];

export const CHANNEL_LABELS: Record<MusicChannelId, string> = {
  sq1: "Lead",
  sq2: "Bass",
  tri: "Chords",
  noise: "Drums",
};

export const CHANNEL_COLUMN_CLASS: Record<MusicChannelId, string> = {
  sq1: "beast2d-music-col-lead",
  sq2: "beast2d-music-col-bass",
  tri: "beast2d-music-col-chords",
  noise: "beast2d-music-col-drums",
};

/** Fixed wave per channel for the MVP tracker. */
export const CHANNEL_WAVE: Record<MusicChannelId, "sqr" | "tri" | "noise"> = {
  sq1: "sqr",
  sq2: "sqr",
  tri: "tri",
  noise: "noise",
};

export const NOTE_MIN = 1;
export const NOTE_MAX = 36;

export function noteToHz(note: number): number {
  if (note < NOTE_MIN) return 0;
  const semitone = 47 + note;
  return 440 * 2 ** ((semitone - 69) / 12);
}

export function cycleNote(current: number): number {
  if (current < NOTE_MIN) return NOTE_MIN;
  if (current >= NOTE_MAX) return 0;
  return current + 1;
}