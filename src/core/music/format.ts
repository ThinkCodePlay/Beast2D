import { MUSIC_CHANNELS, MUSIC_STEPS, MAX_PATTERNS } from "./channels";
import { createDefaultMusicSong, emptyPattern } from "./defaultSong";
import type { MusicPattern, MusicSong } from "./types";

function clampTempo(value: number): number {
  return Math.max(60, Math.min(200, Math.round(value)));
}

function stepList(value: unknown): number[] {
  const source = Array.isArray(value) ? value : [];
  return Array.from({ length: MUSIC_STEPS }, (_, index) => {
    const item = source[index];
    return typeof item === "number" && Number.isFinite(item) ? Math.max(0, Math.min(64, Math.round(item))) : 0;
  });
}

function parsePattern(value: unknown): MusicPattern {
  const pattern = emptyPattern();
  if (!value || typeof value !== "object") return pattern;
  const record = value as Record<string, unknown>;
  const nested = record.channels;
  const source =
    nested && typeof nested === "object" ? (nested as Record<string, unknown>) : record;
  for (const id of MUSIC_CHANNELS) {
    pattern.channels[id] = stepList(source[id]);
  }
  return pattern;
}

export function isMusicSongJson(value: unknown): value is MusicSong {
  if (!value || typeof value !== "object") return false;
  const song = value as MusicSong;
  return song.version === 1 && typeof song.name === "string" && typeof song.tempo === "number";
}

export function parseMusicSong(value: unknown): MusicSong {
  const fallback = createDefaultMusicSong();
  if (!isMusicSongJson(value)) return fallback;
  const raw = value as MusicSong;
  const patterns = Array.isArray(raw.patterns)
    ? raw.patterns.slice(0, MAX_PATTERNS).map((pattern) => parsePattern(pattern))
    : fallback.patterns;
  while (patterns.length < 1) patterns.push(emptyPattern());
  const chain = Array.isArray(raw.chain)
    ? raw.chain
        .map((index) => (typeof index === "number" ? Math.round(index) : 0))
        .filter((index) => index >= 0 && index < patterns.length)
    : [0];
  if (chain.length < 1) chain.push(0);
  return {
    version: 1,
    name: String(raw.name).slice(0, 16) || "theme",
    tempo: clampTempo(raw.tempo),
    loop: Boolean(raw.loop),
    patterns,
    chain: chain.length > 0 ? chain : [0],
  };
}

export function serializeMusicSong(song: MusicSong): MusicSong {
  const patterns = song.patterns.slice(0, MAX_PATTERNS).map((pattern) => {
    const flat: Record<string, number[]> = {};
    for (const id of MUSIC_CHANNELS) {
      flat[id] = stepList(pattern.channels[id]);
    }
    return flat as unknown as MusicPattern;
  });
  const chain = song.chain
    .map((index) => Math.max(0, Math.min(patterns.length - 1, Math.round(index))))
    .slice(0, 32);
  return {
    version: 1,
    name: song.name.slice(0, 16),
    tempo: clampTempo(song.tempo),
    loop: song.loop,
    patterns,
    chain: chain.length > 0 ? chain : [0],
  };
}