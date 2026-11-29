import type { MusicChannelId } from "./channels";

export type MusicPattern = {
  channels: Record<MusicChannelId, number[]>;
};

export type MusicSong = {
  version: 1;
  name: string;
  tempo: number;
  loop: boolean;
  patterns: MusicPattern[];
  /** Pattern indices played in order. */
  chain: number[];
};