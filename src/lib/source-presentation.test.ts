import { describe, expect, it } from "vite-plus/test";
import type {
  LibrarySource,
  MusicLibrary,
  SourceStatus,
  Track,
  TrackUnavailableReason,
} from "@shared/library";
import { presentLibrarySources } from "./source-presentation";

const now = new Date(2026, 10, 11, 12, 0).getTime();

const idle = new Set<number>();

const minute = 60_000;

const hour = 60 * minute;

const permissionCopy =
  "Lume does not have permission to read this folder. Allow access in System Settings, then try again.";

const missingDetail = "ENOENT: no such file or directory, scandir '/music/b'";

const off: SourceStatus = { kind: "off" };

const unscanned: SourceStatus = { kind: "unscanned" };

function scanned(age: number, trackCount = 12): SourceStatus {
  return { kind: "scanned", scannedAt: now - age, trackCount };
}

function missing(lastScannedAt: number | null): SourceStatus {
  return { errorMessage: missingDetail, kind: "missing", lastScannedAt };
}

function failed(errorMessage: string): SourceStatus {
  return { errorMessage, kind: "failed", lastScannedAt: null };
}

const permission: SourceStatus = {
  errorMessage: "EACCES",
  kind: "permission",
  lastScannedAt: null,
};

function source(name: string, status: SourceStatus, id = 1): LibrarySource {
  return { displayPath: `~/Music/${name}`, id, path: `/Users/ada/Music/${name}`, status };
}

function library(sources: LibrarySource[], tracks: Track[] = []): MusicLibrary {
  return { kind: "library", playlists: [], sources, tracks };
}

function track(id: number, unavailableReason: TrackUnavailableReason | null = null): Track {
  return {
    addedAt: id,
    album: null,
    albumArtists: [],
    artists: [],
    artworkUrl: null,
    available: unavailableReason === null,
    bitrate: null,
    bitsPerSample: null,
    channelCount: null,
    codec: null,
    discNumber: null,
    discTotal: null,
    duration: 30,
    format: "WAV",
    genres: [],
    id,
    likedAt: null,
    lossless: true,
    sampleRate: null,
    title: `Track ${id}`,
    trackNumber: null,
    trackTotal: null,
    unavailableReason,
    url: `lume://app/media/${id}`,
    year: null,
  };
}

describe("folder rows", () => {
  it.each([
    {
      status: off,
      row: {
        enabled: false,
        hasIssue: false,
        scanLabel: null,
        statusText: "Off · hidden from library",
      },
      tooltip: undefined,
      trackCountText: null,
    },
    {
      status: unscanned,
      row: { enabled: true, hasIssue: false, scanLabel: "Rescan", statusText: "Not scanned yet" },
      tooltip: undefined,
      trackCountText: null,
    },
    {
      status: scanned(5 * minute, 0),
      row: { enabled: true, hasIssue: false, scanLabel: "Rescan", statusText: "No audio found" },
      tooltip: undefined,
      trackCountText: null,
    },
    {
      status: scanned(30_000, 1284),
      row: { enabled: true, hasIssue: false, scanLabel: "Rescan", statusText: null },
      tooltip: undefined,
      trackCountText: "1,284 tracks",
    },
    {
      status: missing(now - 2 * hour),
      row: { enabled: true, hasIssue: true, scanLabel: "Scan again", statusText: "Unavailable" },
      tooltip: missingDetail,
      trackCountText: null,
    },
    {
      status: permission,
      row: {
        enabled: true,
        hasIssue: true,
        scanLabel: "Scan again",
        statusText: `Couldn’t scan · ${permissionCopy}`,
      },
      tooltip: permissionCopy,
      trackCountText: null,
    },
    {
      status: failed("Disk read failed"),
      row: {
        enabled: true,
        hasIssue: true,
        scanLabel: "Scan again",
        statusText: "Couldn’t scan · Disk read failed",
      },
      tooltip: "Disk read failed",
      trackCountText: null,
    },
    {
      status: failed(""),
      row: {
        enabled: true,
        hasIssue: true,
        scanLabel: "Scan again",
        statusText: "Couldn’t scan · Unknown scan error.",
      },
      tooltip: "Unknown scan error.",
      trackCountText: null,
    },
  ])("shows $row.statusText", ({ row, status, tooltip, trackCountText }) => {
    expect(presentLibrarySources(library([source("a", status)]), idle).folders).toStrictEqual([
      {
        ...row,
        displayPath: "~/Music/a",
        id: 1,
        name: "a",
        path: "/Users/ada/Music/a",
        scanning: false,
        tooltip,
        trackCountText,
      },
    ]);
  });
});

describe("tracks notice", () => {
  it.each([
    { case: "no folders", sources: [], tracks: [], notice: null },
    {
      case: "healthy folders",
      sources: [source("a", scanned(minute))],
      tracks: [track(1)],
      notice: null,
    },
    {
      case: "an unavailable folder",
      sources: [source("a", scanned(minute), 1), source("Archive", missing(hour), 2)],
      tracks: [track(1, "source-missing"), track(2, "file-missing")],
      notice: "Archive is unavailable",
    },
    {
      case: "a folder that could not be read",
      sources: [source("c", failed("Disk read failed"), 3)],
      tracks: [],
      notice: "c couldn’t be scanned",
    },
    {
      case: "a folder without permission",
      sources: [source("d", permission, 4)],
      tracks: [],
      notice: "d couldn’t be scanned",
    },
    {
      case: "a count once several folders fail, leaving off folders out",
      sources: [
        source("a", missing(hour), 1),
        source("b", permission, 2),
        source("c", failed(""), 3),
        source("d", off, 4),
      ],
      tracks: [],
      notice: "3 folders need attention",
    },
    {
      case: "every folder off",
      sources: [source("a", off, 1), source("b", off, 2)],
      tracks: [track(1, "source-off")],
      notice: "All folders are off",
    },
    {
      case: "nothing for an off folder's tracks while another folder is on",
      sources: [source("a", off, 1), source("b", scanned(minute), 2)],
      tracks: [track(1, "source-off"), track(2)],
      notice: null,
    },
    {
      case: "one missing file",
      sources: [source("a", scanned(minute))],
      tracks: [track(1, "file-missing"), track(2)],
      notice: "1 track is missing",
    },
    {
      case: "missing files while another folder is off",
      sources: [source("a", off, 1), source("b", scanned(minute), 2)],
      tracks: [track(1, "source-off"), track(2, "file-missing"), track(3, "file-missing")],
      notice: "2 tracks are missing",
    },
    {
      case: "nothing for the tracks of forgotten folders",
      sources: [],
      tracks: [track(1, "source-forgotten"), track(2, "source-forgotten")],
      notice: null,
    },
  ])("shows $case", ({ notice, sources, tracks }) => {
    expect(presentLibrarySources(library(sources, tracks), idle).notice).toBe(notice);
  });
});

describe("tracks empty state", () => {
  const addMusic = {
    chooseLabel: "Choose folder",
    description: "Choose a folder of audio files. Lume plays them where they are.",
    kind: "add",
    scanning: false,
    title: "Add your music",
  };

  it.each([
    { case: "no folders", sources: [], tracks: [], empty: addMusic },
    { case: "an unscanned folder", sources: [source("a", unscanned)], tracks: [], empty: addMusic },
    {
      case: "the first scanned folder with no audio",
      sources: [source("a", unscanned, 1), source("quiet", scanned(minute, 0), 2)],
      tracks: [],
      empty: {
        chooseLabel: "Choose another folder",
        description: "Lume plays FLAC, M4A, MP3, AAC, OGG, OPUS and WAV files.",
        kind: "no-audio",
        scanning: false,
        sourceId: 2,
        title: "No audio in “quiet”",
      },
    },
    {
      case: "nothing once tracks exist",
      sources: [source("a", scanned(minute))],
      tracks: [track(1, "file-missing")],
      empty: { kind: "hidden" },
    },
    {
      case: "nothing while a folder is off",
      sources: [source("a", off)],
      tracks: [],
      empty: { kind: "hidden" },
    },
    {
      case: "nothing while a folder fails",
      sources: [source("a", scanned(minute, 0), 1), source("b", failed(""), 2)],
      tracks: [],
      empty: { kind: "hidden" },
    },
  ])("shows $case", ({ empty, sources, tracks }) => {
    expect(presentLibrarySources(library(sources, tracks), idle).empty).toStrictEqual(empty);
  });

  it("marks the empty state busy while a first folder scans", () => {
    expect(
      presentLibrarySources(library([source("a", unscanned)]), new Set([1])).empty,
    ).toMatchObject({ kind: "add", scanning: true });
  });
});

describe("while main scans a folder", () => {
  const scanningA = new Set([1]);

  it("shows the row scanning without its last track count", () => {
    const [row] = presentLibrarySources(
      library([source("a", scanned(hour, 40))]),
      scanningA,
    ).folders;

    expect(row).toMatchObject({ scanning: true, statusText: "Scanning…", trackCountText: null });
  });

  it("keeps a folder's notice while its scan runs", () => {
    const sources = [source("a", missing(hour))];

    expect(presentLibrarySources(library(sources), scanningA).notice).toBe("a is unavailable");
    expect(presentLibrarySources(library(sources), scanningA).folders[0]).toMatchObject({
      hasIssue: false,
      statusText: "Scanning…",
    });
  });

  it("ignores a scan reported for a folder that is off", () => {
    const [row] = presentLibrarySources(library([source("a", off)]), scanningA).folders;

    expect(row).toMatchObject({ scanning: false, statusText: "Off · hidden from library" });
  });
});
