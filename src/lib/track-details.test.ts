import { describe, expect, it } from "vite-plus/test";
import type { Track } from "@shared/library";
import { detailsTrackId, listTrackDetails } from "./track-details";

const date = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const addedAt = new Date(2026, 10, 21, 9, 0).getTime();

const likedAt = new Date(2026, 10, 22, 9, 0).getTime();

function track(fields: Partial<Track>): Track {
  return {
    addedAt,
    album: null,
    albumArtists: [],
    artists: [],
    artworkUrl: null,
    available: true,
    unavailableReason: null,
    bitrate: null,
    bitsPerSample: null,
    channelCount: null,
    codec: null,
    discNumber: null,
    discTotal: null,
    duration: null,
    format: "FLAC",
    genres: [],
    id: 1,
    likedAt: null,
    lossless: null,
    sampleRate: null,
    title: "Best Friend",
    trackNumber: null,
    trackTotal: null,
    url: "lume://track/1",
    year: null,
    ...fields,
  };
}

function values(details: ReturnType<typeof listTrackDetails>) {
  return Object.fromEntries(details.map(({ label, value }) => [label, value]));
}

describe("listTrackDetails", () => {
  it("lists every fact in the order the Details tab shows them", () => {
    const details = listTrackDetails(
      track({
        album: "Sons of 1973",
        bitrate: 912_400,
        bitsPerSample: 16,
        channelCount: 2,
        duration: 300.4,
        genres: ["Shibuya-kei", "City pop"],
        likedAt,
        sampleRate: 44_100,
        trackNumber: 1,
        trackTotal: 7,
        year: 1996,
      }),
      { displayPath: "~/Music/Best Friend.flac", size: 34_200_000 },
    );

    expect(details).toEqual([
      { label: "Album", value: "Sons of 1973" },
      { label: "Track", value: "1 of 7" },
      { label: "Year", value: "1996" },
      { label: "Genre", value: "Shibuya-kei, City pop" },
      { label: "Duration", value: "5:00" },
      { label: "Format", value: "FLAC · 16-bit · 44.1 kHz · Stereo" },
      { label: "Bitrate", value: "912 kbps" },
      { label: "Size", value: "34.2 MB" },
      { label: "Added", value: date.format(addedAt) },
      { label: "Liked", value: date.format(likedAt) },
    ]);
  });

  it("leaves a fact blank when the file doesn't say it", () => {
    expect(values(listTrackDetails(track({}), undefined))).toEqual({
      Added: date.format(addedAt),
      Album: "",
      Bitrate: "",
      Duration: "",
      Format: "FLAC",
      Genre: "",
      Liked: "",
      Size: "",
      Track: "",
      Year: "",
    });
  });

  it("shows a track number without a total, and mono or multichannel audio", () => {
    const details = values(
      listTrackDetails(track({ channelCount: 1, sampleRate: 48_000, trackNumber: 3 }), null),
    );

    expect(details.Track).toBe("3");
    expect(details.Format).toBe("FLAC · 48 kHz · Mono");
    expect(values(listTrackDetails(track({ channelCount: 6 }), null)).Format).toBe(
      "FLAC · 6 channels",
    );
  });

  it("sizes small and large files in decimal units", () => {
    const size = (bytes: number) =>
      values(listTrackDetails(track({}), { displayPath: "", size: bytes })).Size;

    expect(size(512)).toBe("512 bytes");
    expect(size(4_500)).toBe("4.5 KB");
    expect(size(1_250_000_000)).toBe("1.3 GB");
  });
});

describe("detailsTrackId", () => {
  it("follows the playing track until a track is asked for", () => {
    expect(detailsTrackId(null, null)).toBeNull();
    expect(detailsTrackId(null, 7)).toBe(7);
  });

  it("shows the asked-for track while the same track keeps playing", () => {
    expect(detailsTrackId({ activeTrackId: 7, trackId: 3 }, 7)).toBe(3);
    expect(detailsTrackId({ activeTrackId: null, trackId: 3 }, null)).toBe(3);
  });

  it("goes back to the playing track once another track starts", () => {
    expect(detailsTrackId({ activeTrackId: 7, trackId: 3 }, 8)).toBe(8);
    expect(detailsTrackId({ activeTrackId: null, trackId: 3 }, 8)).toBe(8);
  });
});
