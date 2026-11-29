import { describe, expect, it } from "vitest";
import { createDefaultMusicSong } from "../src/core/music/defaultSong";
import { isMusicSongJson, parseMusicSong, serializeMusicSong } from "../src/core/music/format";
import { MUSIC_STEPS } from "../src/core/music/channels";

describe("music format", () => {
  it("round-trips the default song", () => {
    const song = createDefaultMusicSong();
    const saved = serializeMusicSong(song);
    const loaded = parseMusicSong(saved);
    expect(loaded.version).toBe(1);
    expect(loaded.patterns[0]?.channels.sq1.length).toBe(MUSIC_STEPS);
    expect(loaded.chain.length).toBeGreaterThan(0);
  });

  it("rejects invalid json", () => {
    expect(isMusicSongJson(null)).toBe(false);
    expect(isMusicSongJson({ version: 2 })).toBe(false);
  });

  it("clamps tempo", () => {
    const song = parseMusicSong({ version: 1, name: "x", tempo: 999, loop: false, patterns: [], chain: [0] });
    expect(song.tempo).toBe(200);
  });
});