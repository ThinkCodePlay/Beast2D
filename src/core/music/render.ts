import { MUSIC_STEPS } from "./channels";
import { scheduleMusicSong } from "./scheduleSteps";
import type { MusicSong } from "./types";

function stepSeconds(tempo: number): number {
  return (60 / tempo) / 4;
}

export function songDurationSeconds(song: MusicSong): number {
  const stepDur = stepSeconds(song.tempo);
  return song.chain.length * MUSIC_STEPS * stepDur;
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
  scheduleMusicSong(offline, song, master, 0.02, 0.18);
  return offline.startRendering();
}

/** RMS in [startSec, endSec) for bounce tests. */
export function bufferRmsInRange(buffer: AudioBuffer, startSec: number, endSec: number): number {
  const data = buffer.getChannelData(0);
  const start = Math.max(0, Math.floor(startSec * buffer.sampleRate));
  const end = Math.min(data.length, Math.floor(endSec * buffer.sampleRate));
  if (end <= start) return 0;
  let sum = 0;
  for (let index = start; index < end; index += 1) {
    const sample = data[index] ?? 0;
    sum += sample * sample;
  }
  return Math.sqrt(sum / (end - start));
}