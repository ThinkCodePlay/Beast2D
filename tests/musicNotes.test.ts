import { describe, expect, it } from "vitest";
import { formatTrackerNote, semitoneToNote } from "../src/core/music/notes";

describe("music notes", () => {
  it("formats C-3 for note index 1", () => {
    expect(formatTrackerNote(1, "sq1")).toBe("C-3");
  });

  it("maps semitone 72 to note index 25", () => {
    expect(semitoneToNote(72)).toBe(25);
    expect(formatTrackerNote(25, "sq1")).toBe("C-5");
  });

  it("formats drum hits", () => {
    expect(formatTrackerNote(0, "noise")).toBe("--");
    expect(formatTrackerNote(1, "noise")).toBe("D-#1");
  });
});