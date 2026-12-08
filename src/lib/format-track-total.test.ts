import { describe, expect, it } from "vite-plus/test";
import { formatHoursAndMinutes, formatTrackTotal, sumTrackSeconds } from "./format-track-total";

const HOUR = 3_600;

describe("formatTrackTotal", () => {
  it.each([
    { case: "an empty list", trackCount: 0, seconds: 0, text: "0 tracks" },
    { case: "one track", trackCount: 1, seconds: 4 * 60, text: "1 track, 4 min" },
    { case: "a total under a minute", trackCount: 1, seconds: 59, text: "1 track, 1 min" },
    { case: "minutes", trackCount: 9, seconds: 48 * 60, text: "9 tracks, 48 min" },
    { case: "exactly one hour", trackCount: 12, seconds: HOUR, text: "12 tracks, 1 hr" },
    { case: "whole hours", trackCount: 31, seconds: 2 * HOUR + 20, text: "31 tracks, 2 hr" },
    { case: "tracks with unknown durations", trackCount: 3, seconds: 0, text: "3 tracks" },
    {
      case: "more than a day, still in hours",
      trackCount: 1_284,
      seconds: 92 * HOUR + 7 * 60,
      text: `${(1_284).toLocaleString()} tracks, 92 hr 7 min`,
    },
  ])("reads $case as “$text”", ({ trackCount, seconds, text }) => {
    expect(formatTrackTotal({ trackCount, seconds })).toBe(text);
  });

  it("counts the matches against the whole list while filtering", () => {
    expect(
      formatTrackTotal({ trackCount: 1_284, seconds: 92 * HOUR, filter: { matchedCount: 12 } }),
    ).toBe(`12 of ${(1_284).toLocaleString()} tracks`);
    expect(formatTrackTotal({ trackCount: 1, seconds: 60, filter: { matchedCount: 1 } })).toBe(
      "1 of 1 track",
    );
  });

  it("shows no total when the filter matches nothing", () => {
    expect(
      formatTrackTotal({ trackCount: 9, seconds: 48 * 60, filter: { matchedCount: 0 } }),
    ).toBeNull();
  });
});

describe("formatHoursAndMinutes", () => {
  it.each([
    { seconds: 0, text: "0 min" },
    { seconds: 29, text: "1 min" },
    { seconds: 10 * 60 + 29, text: "10 min" },
    { seconds: HOUR - 20, text: "1 hr" },
    { seconds: 25 * HOUR + 60, text: "25 hr 1 min" },
  ])("reads $seconds seconds as “$text”", ({ seconds, text }) => {
    expect(formatHoursAndMinutes(seconds)).toBe(text);
  });
});

describe("sumTrackSeconds", () => {
  it("adds known durations and skips missing ones", () => {
    expect(sumTrackSeconds([{ duration: 65 }, { duration: null }, { duration: 65.5 }])).toBe(130.5);
  });
});
