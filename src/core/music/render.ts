import {
  CHANNEL_WAVE,
  MUSIC_CHANNELS,
  MUSIC_STEPS,
  NOTE_MIN,
  noteToHz,
  type MusicChannelId,
} from "./channels";
import type { MusicSong } from "./types";

const ATTACK = 0.008;
const RELEASE = 0.04;

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const real = new Float32Array(32);
  const imag = new Float32Array(32);
  const width = Math.min(0.9, Math.max(0.05, duty));
  for (let harmonic = 1; harmonic < real.length; harmonic += 1) {
    imag[harmonic] = (2 / (harmonic * Math.PI)) * Math.sin(harmonic * Math.PI * width);
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let state = 0x12345678;
  for (let index = 0; index < length; index += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    data[index] = ((state >>> 0) / 4294967296) * 2 - 1;
  }
  return buffer;
}

function stepSeconds(tempo: number): number {
  return (60 / tempo) / 4;
}

export function songDurationSeconds(song: MusicSong): number {
  const stepDur = stepSeconds(song.tempo);
  return song.chain.length * MUSIC_STEPS * stepDur;
}

type ActiveVoice = {
  channel: MusicChannelId;
  osc?: OscillatorNode;
  noise?: AudioBufferSourceNode;
  gain: GainNode;
};

function scheduleNote(
  ctx: BaseAudioContext,
  wave: "sqr" | "tri" | "noise",
  hz: number,
  start: number,
  duration: number,
  destination: AudioNode,
  voices: ActiveVoice[],
): void {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.14, start + ATTACK);
  gain.gain.setValueAtTime(0.14, Math.max(start + ATTACK, start + duration - RELEASE));
  gain.gain.linearRampToValueAtTime(0, start + duration);
  gain.connect(destination);

  if (wave === "noise") {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    source.loop = true;
    const amp = hz > 0 ? 0.4 + (hz / 880) * 0.6 : 0.5;
    source.playbackRate.value = amp;
    source.connect(gain);
    source.start(start);
    source.stop(start + duration);
    voices.push({ channel: "noise", noise: source, gain });
    return;
  }

  const osc = ctx.createOscillator();
  if (wave === "tri") {
    osc.type = "triangle";
  } else {
    osc.setPeriodicWave(pulseWave(ctx, 0.5));
  }
  osc.frequency.value = Math.max(40, hz);
  osc.connect(gain);
  osc.start(start);
  osc.stop(start + duration);
  voices.push({ channel: "sq1", osc, gain });
}

function schedulePattern(
  ctx: BaseAudioContext,
  patternIndex: number,
  song: MusicSong,
  patternOffsetSteps: number,
  stepDur: number,
  destination: AudioNode,
): ActiveVoice[] {
  const pattern = song.patterns[patternIndex];
  if (!pattern) return [];
  const voices: ActiveVoice[] = [];
  const base = patternOffsetSteps * stepDur;

  for (let step = 0; step < MUSIC_STEPS; step += 1) {
    const time = base + step * stepDur;
    for (const channel of MUSIC_CHANNELS) {
      const note = pattern.channels[channel][step] ?? 0;
      if (note < NOTE_MIN && channel !== "noise") continue;
      if (channel === "noise" && note < 1) continue;
      const wave = CHANNEL_WAVE[channel];
      const hz = channel === "noise" ? 220 : noteToHz(note);
      scheduleNote(ctx, wave, hz, time, stepDur * 0.95, destination, voices);
    }
  }
  return voices;
}

export async function renderSongToBuffer(song: MusicSong): Promise<AudioBuffer> {
  const stepDur = stepSeconds(song.tempo);
  const totalSteps = song.chain.length * MUSIC_STEPS;
  const duration = totalSteps * stepDur + 0.05;
  const sampleRate = 44100;
  const Ctx =
    globalThis.OfflineAudioContext ??
    (globalThis as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Ctx) {
    throw new Error("OfflineAudioContext unavailable");
  }
  const offline = new Ctx(2, Math.ceil(duration * sampleRate), sampleRate);
  const master = offline.createGain();
  master.gain.value = 0.85;
  master.connect(offline.destination);

  song.chain.forEach((patternIndex, chainIndex) => {
    schedulePattern(offline, patternIndex, song, chainIndex * MUSIC_STEPS, stepDur, master);
  });

  return offline.startRendering();
}