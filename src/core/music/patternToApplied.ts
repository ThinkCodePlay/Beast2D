import { CHIPS, applyChip, type AppliedSfx, type LiveChipId, type SfxSound, type WaveId } from "../sfx/chips";
import { PITCH_MAX, clampPitch } from "../sfx/grid";
import { CHANNEL_WAVE, MUSIC_STEPS, NOTE_MIN, noteToHz, type MusicChannelId } from "./channels";

const MUSIC_KNOBS: SfxSound["knobs"] = {
  vol: 200,
  attack: 8,
  decay: 200,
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

export function patternChannelToApplied(
  channel: MusicChannelId,
  steps: number[],
  cartChip: LiveChipId = "pico",
): AppliedSfx {
  const wave = CHANNEL_WAVE[channel] as WaveId;
  const pitch = Array.from({ length: MUSIC_STEPS }, (_, index) => {
    const note = steps[index] ?? 0;
    if (channel === "noise") return note >= 1 ? musicNoteToPitch(12, cartChip) : 0;
    return musicNoteToPitch(note, cartChip);
  });
  const volume = Array.from({ length: MUSIC_STEPS }, (_, index) => {
    const note = steps[index] ?? 0;
    if (channel === "noise") return note >= 1 ? 12 : 0;
    return note >= NOTE_MIN ? 15 : 0;
  });
  const sound: SfxSound = {
    name: channel,
    chip: null,
    wave,
    loop: false,
    knobs: { ...MUSIC_KNOBS },
    pitch,
    volume,
  };
  return applyChip(sound, cartChip);
}