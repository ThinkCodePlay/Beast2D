import { MUSIC_STEPS } from "./channels";
import { getMusicSong } from "./bank";
import { renderSongToBuffer } from "./render";
import type { MusicSong } from "./types";

type Transport = {
  started: number;
  stepDur: number;
  totalSteps: number;
  loop: boolean;
  clock: AudioContext | null;
};

let audio: AudioContext | null = null;
let wavSource: AudioBufferSourceNode | null = null;
let playToken = 0;
let transport: Transport | null = null;
let cachedSongKey = "";
let cachedBuffer: AudioBuffer | null = null;

function songKey(song: MusicSong): string {
  return JSON.stringify(song);
}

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
  if (wavSource) {
    try {
      wavSource.stop();
    } catch {
      /* already stopped */
    }
    wavSource.disconnect();
    wavSource = null;
  }
  transport = null;
}

export function stopMusic(): void {
  playToken += 1;
  halt();
}

export function musicPlayhead(): { step: number; patternStep: number } | null {
  if (!transport) return null;
  const now = transport.clock ? transport.clock.currentTime : performance.now() / 1000;
  const elapsed = now - transport.started;
  if (elapsed < 0) return { step: 0, patternStep: 0 };
  const step = Math.floor(elapsed / transport.stepDur);
  if (!transport.loop && step >= transport.totalSteps) return null;
  const wrapped = ((step % transport.totalSteps) + transport.totalSteps) % transport.totalSteps;
  return { step: wrapped, patternStep: wrapped % MUSIC_STEPS };
}

async function ensureBuffer(song: MusicSong): Promise<AudioBuffer | null> {
  const key = songKey(song);
  if (cachedBuffer && cachedSongKey === key) return cachedBuffer;
  try {
    cachedBuffer = await renderSongToBuffer(song);
    cachedSongKey = key;
    return cachedBuffer;
  } catch {
    return null;
  }
}

/** Bounce and play the rendered WAV (not a live multi-channel synth). */
export async function playMusicPreview(): Promise<void> {
  const song = getMusicSong();
  const buffer = await ensureBuffer(song);
  stopMusic();
  const token = playToken;
  const stepDur = (60 / song.tempo) / 4;
  const totalSteps = song.chain.length * MUSIC_STEPS;
  const ctx = context();
  if (!buffer || !ctx) {
    transport = {
      started: performance.now() / 1000,
      stepDur,
      totalSteps,
      loop: song.loop,
      clock: null,
    };
    return;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  wavSource = source;
  const started = ctx.currentTime + 0.02;
  transport = { started, stepDur, totalSteps, loop: song.loop, clock: ctx };
  source.onended = () => {
    if (playToken !== token) return;
    if (song.loop) {
      void playMusicPreview();
      return;
    }
    halt();
  };
  source.start(started);
}

export async function bounceMusicWav(song: MusicSong): Promise<Uint8Array> {
  const { encodeWav } = await import("./wav");
  const buffer = await renderSongToBuffer(song);
  cachedBuffer = buffer;
  cachedSongKey = songKey(song);
  return encodeWav(buffer);
}