import { getMusicSong } from "./bank";

let audio: AudioContext | null = null;
let decoded: AudioBuffer | null = null;
let source: AudioBufferSourceNode | null = null;

function context(): AudioContext | null {
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audio) audio = new Ctor();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function halt(): void {
  if (source) {
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source.disconnect();
    source = null;
  }
}

/** Bundled cart WAV URL (Vite `?url` import). Tracker never runs in the player. */
export async function initCartMusic(url: string): Promise<void> {
  const ctx = context();
  if (!ctx || !url) return;
  try {
    const response = await fetch(url);
    if (!response.ok) return;
    const data = await response.arrayBuffer();
    decoded = await ctx.decodeAudioData(data);
  } catch {
    decoded = null;
  }
}

export async function reloadCartMusicFromUrl(url: string): Promise<void> {
  await initCartMusic(url);
}

export function playCartMusicLoop(): void {
  const ctx = context();
  if (!ctx || !decoded) return;
  halt();
  source = ctx.createBufferSource();
  source.buffer = decoded;
  source.loop = getMusicSong().loop;
  source.connect(ctx.destination);
  source.start(0);
}

export function stopCartMusic(): void {
  halt();
}

export function cartMusicReady(): boolean {
  return decoded !== null;
}

/** After SAVE replaces the WAV on disk, point playback at the new blob. */
export async function setCartMusicFromBytes(bytes: Uint8Array): Promise<void> {
  const ctx = context();
  if (!ctx) return;
  const slice = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  decoded = await ctx.decodeAudioData(slice as ArrayBuffer);
  playCartMusicLoop();
}