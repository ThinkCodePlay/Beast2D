import { MUSIC_CHANNELS, MUSIC_STEPS } from "./channels";
import { getMusicSong } from "./bank";
import { patternChannelToApplied } from "./patternToApplied";
import { renderSongToBuffer } from "./render";
import { scheduleAppliedSfx } from "../sfx/synth";
import type { MusicSong } from "./types";

type Transport = {
  started: number;
  stepDur: number;
  totalSteps: number;
  loop: boolean;
  clock: AudioContext | null;
};

let audio: AudioContext | null = null;
let liveNodes: AudioScheduledSourceNode[] = [];
let playToken = 0;
let transport: Transport | null = null;
function context(): AudioContext | null {
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audio) audio = new Ctor();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function haltLive(): void {
  for (const node of liveNodes) {
    try {
      node.stop();
    } catch {
      /* already stopped */
    }
    node.disconnect();
  }
  liveNodes = [];
  transport = null;
}

export function stopMusic(): void {
  playToken += 1;
  haltLive();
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

function scheduleLivePreview(ctx: AudioContext, song: MusicSong, token: number): void {
  const stepDur = (60 / song.tempo) / 4;
  const totalSteps = song.chain.length * MUSIC_STEPS;
  const started = ctx.currentTime + 0.02;
  transport = { started, stepDur, totalSteps, loop: song.loop, clock: ctx };

  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);

  song.chain.forEach((patternIndex, chainIndex) => {
    const pattern = song.patterns[patternIndex];
    if (!pattern) return;
    const patternStart = started + chainIndex * MUSIC_STEPS * stepDur;
    for (const channel of MUSIC_CHANNELS) {
      const applied = patternChannelToApplied(channel, pattern.channels[channel]);
      const voices = scheduleAppliedSfx(ctx, applied, {
        destination: master,
        started: patternStart,
        stepDur,
        stepCount: MUSIC_STEPS,
        masterLevel: 0.18,
      });
      liveNodes.push(...voices);
    }
  });

  const durationMs = totalSteps * stepDur * 1000 + 80;
  window.setTimeout(() => {
    if (playToken !== token) return;
    if (song.loop) {
      haltLive();
      scheduleLivePreview(ctx, song, token);
      return;
    }
    haltLive();
  }, durationMs);
}

/** Live preview via the SFX synth scheduler (same path as bounce). */
export async function playMusicPreview(): Promise<void> {
  const song = getMusicSong();
  stopMusic();
  const token = playToken;
  const stepDur = (60 / song.tempo) / 4;
  const totalSteps = song.chain.length * MUSIC_STEPS;
  const ctx = context();
  if (!ctx) {
    transport = {
      started: performance.now() / 1000,
      stepDur,
      totalSteps,
      loop: song.loop,
      clock: null,
    };
    return;
  }
  scheduleLivePreview(ctx, song, token);
}

export async function bounceMusicWav(song: MusicSong): Promise<Uint8Array> {
  const { encodeWav } = await import("./wav");
  const buffer = await renderSongToBuffer(song);
  return encodeWav(buffer);
}