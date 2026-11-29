import { scheduleAppliedSfx } from "../sfx/synth";
import { MUSIC_CHANNELS, MUSIC_STEPS, NOTE_MIN, type MusicChannelId } from "./channels";
import { stepChannelToApplied } from "./patternToApplied";

/** One synth voice per non-empty step so pattern-wide decay cannot mute later hits. */
export function schedulePatternChannelSteps(
  ctx: BaseAudioContext,
  channel: MusicChannelId,
  steps: number[],
  destination: AudioNode,
  patternStart: number,
  stepDur: number,
  masterLevel: number,
): AudioScheduledSourceNode[] {
  const nodes: AudioScheduledSourceNode[] = [];
  for (let step = 0; step < MUSIC_STEPS; step += 1) {
    const note = steps[step] ?? 0;
    if (channel !== "noise" && note < NOTE_MIN) continue;
    if (channel === "noise" && note < 1) continue;
    const applied = stepChannelToApplied(channel, note);
    if (!applied) continue;
    nodes.push(
      ...scheduleAppliedSfx(ctx, applied, {
        destination,
        started: patternStart + step * stepDur,
        stepDur,
        stepCount: 1,
        masterLevel,
      }),
    );
  }
  return nodes;
}

export function scheduleMusicSong(
  ctx: BaseAudioContext,
  song: import("./types").MusicSong,
  destination: AudioNode,
  started: number,
  masterLevel: number,
): AudioScheduledSourceNode[] {
  const stepDur = (60 / song.tempo) / 4;
  const nodes: AudioScheduledSourceNode[] = [];
  song.chain.forEach((patternIndex, chainIndex) => {
    const pattern = song.patterns[patternIndex];
    if (!pattern) return;
    const patternStart = started + chainIndex * MUSIC_STEPS * stepDur;
    for (const channel of MUSIC_CHANNELS) {
      nodes.push(
        ...schedulePatternChannelSteps(
          ctx,
          channel,
          pattern.channels[channel],
          destination,
          patternStart,
          stepDur,
          masterLevel,
        ),
      );
    }
  });
  return nodes;
}