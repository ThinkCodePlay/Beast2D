import { CHIPS, applyChip, type AppliedSfx, type LiveChipId, type SfxSound, type WaveId } from "../sfx/chips";
import { PITCH_MAX, clampPitch } from "../sfx/grid";
import { CHANNEL_WAVE, NOTE_MIN, noteToHz, type MusicChannelId } from "./channels";

/** One-step hit: attack 0 so the step envelope gate is volume-only. */
const MUSIC_STEP_KNOBS: SfxSound["knobs"] = {
  vol: 200,
  attack: 0,
  decay: 40,
  rate: 140,
  slide: 0,
  vibrato: 0,
  duty: 128,
  cutoff: 191,
};

function musicNoteToPitch(note: number, chip: LiveChipId): number {
  if (note < NOTE_MIN) return 0;
  const spec = CHIPS[chip];
  const hz = noteToHz(note);
  const [lo, hi] = spec.pitchHz;
  if (hz <= lo) return 0;
  const t = Math.log(hz / lo) / Math.log(hi / lo);
  return clampPitch(t * PITCH_MAX);
}

/** Single-step AppliedSfx for scheduleAppliedSfx with stepCount 1. */
export function stepChannelToApplied(
  channel: MusicChannelId,
  note: number,
  cartChip: LiveChipId = "pico",
): AppliedSfx | null {
  if (channel !== "noise" && note < NOTE_MIN) return null;
  if (channel === "noise" && note < 1) return null;
  const wave = CHANNEL_WAVE[channel] as WaveId;
  const pitchValue =
    channel === "noise" ? musicNoteToPitch(12, cartChip) : musicNoteToPitch(note, cartChip);
  const volumeValue = channel === "noise" ? 12 : 15;
  const sound: SfxSound = {
    name: channel,
    chip: null,
    wave,
    loop: false,
    knobs: { ...MUSIC_STEP_KNOBS },
    pitch: [pitchValue],
    volume: [volumeValue],
  };
  return applyChip(sound, cartChip);
}