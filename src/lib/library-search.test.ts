import { expect, it } from "vite-plus/test";
import type { PlaylistSummary, Track } from "@shared/library";
import { type Destination, searchLibrary } from "./library-search";

function track(
  id: number,
  title: string,
  fields: Partial<Pick<Track, "artists" | "album" | "available">> = {},
): Track {
  return {
    addedAt: 0,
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
    duration: 30,
    format: "wav",
    genres: [],
    id,
    likedAt: null,
    lossless: true,
    sampleRate: null,
    title,
    trackNumber: null,
    trackTotal: null,
    url: `lume://track/${id}`,
    year: null,
    ...fields,
  };
}

function playlist(id: number, title: string): PlaylistSummary {
  return { description: null, id, imageUrl: null, title, trackCount: 0 };
}

function destinationTitle(destination: Destination) {
  return destination.kind === "playlist" ? destination.playlist.title : destination.title;
}

function search(tracks: Track[], query: string, playlists: PlaylistSummary[] = []) {
  const results = searchLibrary({ tracks, playlists }, query);

  return {
    tracks: results.tracks.map((result) => result.title),
    destinations: results.destinations.map(destinationTitle),
  };
}

it("offers no tracks but every destination in sidebar order for a blank query", () => {
  const playlists = Array.from({ length: 6 }, (_, index) => playlist(index + 1, `Mix ${index}`));

  expect(search([track(1, "Night")], "  ", playlists)).toEqual({
    tracks: [],
    destinations: ["Tracks", "Liked", ...playlists.map((result) => result.title)],
  });
});

it("goes to Tracks, Liked and playlists whose names contain the query, regardless of case", () => {
  const playlists = [playlist(1, "Weekend"), playlist(2, "Night drive")];

  expect(search([], "K", playlists).destinations).toEqual(["Tracks", "Liked", "Weekend"]);
  expect(search([], "liKE", playlists).destinations).toEqual(["Liked"]);
});

it("lists titles that start with the query first, then the other matches, each in library order", () => {
  const tracks = [
    track(1, "Midnight", { artists: ["Night Owls"] }),
    track(2, "Night Train"),
    track(3, "Late", { album: "Nights" }),
    track(4, "Nightfall"),
  ];

  expect(search(tracks, "night").tracks).toEqual(["Night Train", "Nightfall", "Midnight", "Late"]);
});

it("leaves out unavailable tracks", () => {
  expect(
    search([track(1, "Night", { available: false }), track(2, "Nights")], "night").tracks,
  ).toEqual(["Nights"]);
});

it("shows at most eight tracks and four playlists once there is a query", () => {
  const tracks = Array.from({ length: 10 }, (_, index) => track(index + 1, `Song ${index + 1}`));
  const playlists = Array.from({ length: 6 }, (_, index) => playlist(index + 1, `Songs ${index}`));

  const results = search(tracks, "song", playlists);

  expect(results.tracks).toEqual(tracks.slice(0, 8).map((result) => result.title));
  expect(results.destinations).toEqual(playlists.slice(0, 4).map((result) => result.title));
});
