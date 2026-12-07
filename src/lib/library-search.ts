import type { PlaylistSummary, Track } from "@shared/library";
import { filterPlaylists, matchesTitle } from "./playlist-filter";
import { matchesTrackFilter, normalizeSearchText, parseTrackFilter } from "./track-filter";

const TRACK_RESULT_LIMIT = 8;

const PLAYLIST_RESULT_LIMIT = 4;

const VIEW_DESTINATIONS = [
  { kind: "tracks", title: "Tracks" },
  { kind: "liked", title: "Liked" },
] as const;

export type Destination =
  | (typeof VIEW_DESTINATIONS)[number]
  | { readonly kind: "playlist"; readonly playlist: PlaylistSummary };

export type LibrarySearchResults = {
  readonly tracks: readonly Track[];
  readonly destinations: readonly Destination[];
};

export function searchLibrary(
  library: { tracks: readonly Track[]; playlists: readonly PlaylistSummary[] },
  query: string,
): LibrarySearchResults {
  const filter = parseTrackFilter(query);
  const toDestination = (playlist: PlaylistSummary) => ({ kind: "playlist" as const, playlist });

  if (!filter) {
    return {
      tracks: [],
      destinations: [...VIEW_DESTINATIONS, ...library.playlists.map(toDestination)],
    };
  }

  const matches = library.tracks.filter(
    (track) => track.available && matchesTrackFilter(track, filter),
  );

  const startsWithQuery = (track: Track) =>
    normalizeSearchText(track.title).startsWith(filter.normalizedText);

  return {
    tracks: [
      ...matches.filter(startsWithQuery),
      ...matches.filter((track) => !startsWithQuery(track)),
    ].slice(0, TRACK_RESULT_LIMIT),
    destinations: [
      ...VIEW_DESTINATIONS.filter((view) => matchesTitle(view.title, query)),
      ...filterPlaylists(library.playlists, query)
        .slice(0, PLAYLIST_RESULT_LIMIT)
        .map((match) => toDestination(match.playlist)),
    ],
  };
}
