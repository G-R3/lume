import type { MusicLibrary, PlaylistDetails, Track } from "@shared/library";
import { libraryRows, likedRows, playlistRows, sortRows, type TrackSort } from "../track-sort";
import type { SessionSource } from "./commands";
import type { PlayableSource, QueueSource, SourceEntry, SourceIdentity } from "./model";

export function sameSource(source: QueueSource | SourceIdentity, identity: SourceIdentity) {
  switch (source.kind) {
    case "all-tracks":
    case "liked":
      return identity.kind === source.kind;
    case "playlist":
    case "deleted-playlist":
      return identity.kind === "playlist" && identity.playlistId === source.playlistId;
  }
}

export function sourceIdentity(source: QueueSource): SourceIdentity {
  switch (source.kind) {
    case "all-tracks":
    case "liked":
      return { kind: source.kind };
    case "playlist":
    case "deleted-playlist":
      return { kind: "playlist", playlistId: source.playlistId };
  }
}

export function sessionSource(
  source: PlayableSource,
  rows: readonly { sourceEntryId: number; track: { id: number } }[],
  filter: string | null,
  sort: TrackSort,
): SessionSource {
  return { source, entries: rows.map(toEntry), filter, sort };
}

export function libraryEntries(library: MusicLibrary, sort: TrackSort): SourceEntry[] {
  return sortRows({ kind: "all-tracks" }, libraryRows(library.tracks), sort).map(toEntry);
}

export function likedEntries(library: MusicLibrary, sort: TrackSort): SourceEntry[] {
  return sortRows({ kind: "liked" }, likedRows(library.tracks), sort).map(toEntry);
}

export function playlistEntries(
  playlist: PlaylistDetails,
  tracksById: ReadonlyMap<number, Track>,
  sort: TrackSort,
): SourceEntry[] {
  const view = { kind: "playlist", playlistId: playlist.id } as const;

  return sortRows(view, playlistRows(playlist, tracksById), sort).map(toEntry);
}

function toEntry(row: { sourceEntryId: number; track: { id: number } }): SourceEntry {
  return { sourceEntryId: row.sourceEntryId, trackId: row.track.id };
}
