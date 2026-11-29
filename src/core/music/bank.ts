import { createDefaultMusicSong } from "./defaultSong";
import { parseMusicSong, serializeMusicSong } from "./format";
import type { MusicSong } from "./types";

export const CART_MUSIC_STORAGE_KEY = "beast2d-cart-music";

type Listener = () => void;

const listeners = new Set<Listener>();

let song: MusicSong | null = null;

function readStored(): MusicSong | null {
  try {
    const raw = globalThis.localStorage?.getItem(CART_MUSIC_STORAGE_KEY);
    if (!raw) return null;
    return parseMusicSong(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function persist(state: MusicSong): void {
  try {
    globalThis.localStorage?.setItem(CART_MUSIC_STORAGE_KEY, JSON.stringify(serializeMusicSong(state)));
  } catch {
    /* ignore */
  }
}

function requireSong(): MusicSong {
  if (!song) initMusicSong();
  return song!;
}

function publish(): void {
  if (!song) return;
  persist(song);
  for (const listener of listeners) listener();
}

export function initMusicSong(fileSeed?: unknown): void {
  const stored = readStored();
  if (stored) {
    song = stored;
    return;
  }
  if (fileSeed !== undefined) {
    song = parseMusicSong(fileSeed);
  } else {
    song = createDefaultMusicSong();
  }
  persist(song);
}

export function getMusicSong(): MusicSong {
  return requireSong();
}

export function replaceMusicSong(next: MusicSong): void {
  song = next;
  publish();
}

export function updateMusicSong(edit: (state: MusicSong) => void): void {
  edit(requireSong());
  publish();
}

export function subscribeMusicSong(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetMusicSong(next = createDefaultMusicSong()): void {
  song = next;
  try {
    globalThis.localStorage?.removeItem(CART_MUSIC_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  for (const listener of listeners) listener();
}