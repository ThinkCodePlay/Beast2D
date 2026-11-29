import { MUSIC_CHANNELS, MUSIC_STEPS } from "./channels";
import { patternChannelToApplied } from "./patternToApplied";
import { scheduleAppliedSfx } from "../sfx/synth";
import type { MusicSong } from "./types";

function stepSeconds(tempo: number): number {
  return (60 / tempo) / 4;
}

export function songDurationSeconds(song: MusicSong): number {
  const stepDur = stepSeconds(song.tempo);
  return song.chain.length * MUSIC_STEPS * stepDur;
}

function scheduleSong(
  ctx: BaseAudioContext,
  song: MusicSong,
  destination: AudioNode,
  started: number,
): void {
  const stepDur = stepSeconds(song.tempo);
  song.chain.forEach((patternIndex, chainIndex) => {
    const pattern = song.patterns[patternIndex];
    if (!pattern) return;
    const patternStart = started + chainIndex * MUSIC_STEPS * stepDur;
    for (const channel of MUSIC_CHANNELS) {
      const applied = patternChannelToApplied(channel, pattern.channels[channel]);
      scheduleAppliedSfx(ctx, applied, {
        destination,
        started: patternStart,
        stepDur,
        stepCount: MUSIC_STEPS,
        masterLevel: 0.18,
      });
    }
  });
}

export async function renderSongToBuffer(song: MusicSong): Promise<AudioBuffer> {
  const stepDur = stepSeconds(song.tempo);
  const totalSteps = song.chain.length * MUSIC_STEPS;
  const duration = totalSteps * stepDur + 0.08;
  const sampleRate = 44100;
  const Ctx =
    globalThis.OfflineAudioContext ??
    (globalThis as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Ctx) {
    throw new Error("OfflineAudioContext unavailable");
  }
  const offline = new Ctx(2, Math.ceil(duration * sampleRate), sampleRate);
  const master = offline.createGain();
  master.gain.value = 1;
  master.connect(offline.destination);
  scheduleSong(offline, song, master, 0.02);
  return offline.startRendering();
}