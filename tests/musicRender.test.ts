import { describe, expect, it } from "vitest";
import { emptyPattern } from "../src/core/music/defaultSong";
import { bufferRmsInRange, renderSongToBuffer, songDurationSeconds } from "../src/core/music/render";
import type { MusicSong } from "../src/core/music/types";
import { encodeWav } from "../src/core/music/wav";

function hasOfflineContext(): boolean {
  return (
    typeof globalThis.OfflineAudioContext === "function" ||
    typeof (globalThis as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext ===
      "function"
  );
}

function songWithNoteAtStep(step: number, note: number): MusicSong {
  const pattern = emptyPattern();
  pattern.channels.sq1[step] = note;
  return {
    version: 1,
    name: "test",
    tempo: 120,
    loop: false,
    patterns: [pattern],
    chain: [0],
  };
}

describe("music render", () => {
  it("computes song duration from chain", () => {
    const song = songWithNoteAtStep(0, 1);
    expect(songDurationSeconds(song)).toBeGreaterThan(0);
  });

  it("writes a wav header", () => {
    const bytes = encodeWav({
      length: 4,
      numberOfChannels: 1,
      sampleRate: 44100,
      getChannelData: () => new Float32Array([0, 0.25, -0.25, 0]),
    } as AudioBuffer);
    expect(bytes[0]).toBe(0x52);
    expect(bytes[1]).toBe(0x49);
    expect(bytes[2]).toBe(0x46);
    expect(bytes[3]).toBe(0x46);
  });

  it("bounce keeps mid- and late-step notes audible", async () => {
    if (!hasOfflineContext()) return;
    const stepDur = (60 / 120) / 4;
    for (const step of [8, 15] as const) {
      const song = songWithNoteAtStep(step, 1);
      const buffer = await renderSongToBuffer(song);
      const start = 0.02 + step * stepDur;
      const rms = bufferRmsInRange(buffer, start, start + stepDur * 0.9);
      expect(rms).toBeGreaterThan(0.0005);
    }
  });
});