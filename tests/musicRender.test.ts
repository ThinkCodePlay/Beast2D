import { describe, expect, it } from "vitest";
import { createDefaultMusicSong } from "../src/core/music/defaultSong";
import { songDurationSeconds } from "../src/core/music/render";
import { encodeWav } from "../src/core/music/wav";

describe("music render", () => {
  it("computes song duration from chain", () => {
    const song = createDefaultMusicSong();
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
});