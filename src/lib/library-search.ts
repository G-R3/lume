import type { PlaylistSummary, Track } from "@shared/library";
import { filterPlaylists } from "./playlist-filter";
import { matchesTrackFilter, normalizeSearchText, parseTrackFilter } from "./track-filter";

const TRACK_RESULT_LIMIT = 8;

const PLAYLIST_RESULT_LIMIT = 4;

export type LibrarySearchResults = {
  readonly tracks: readonly Track[];
  readonly playlists: readonly PlaylistSummary[];
};

export function searchLibrary(
  library: { tracks: readonly Track[]; playlists: readonly PlaylistSummary[] },
  query: string,
): LibrarySearchResults {
  const filter = parseTrackFilter(query);

  if (!filter) return { tracks: [], playlists: [] };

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
    playlists: filterPlaylists(library.playlists, query)
      .slice(0, PLAYLIST_RESULT_LIMIT)
      .map((match) => match.playlist),
  };
}
