import { useNavigate, useParams } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import type { PlaylistDetails } from "@shared/library";
import { FilterField, type FilterFieldHandle } from "@/components/filter-field";
import { EmptyTrackList } from "@/components/empty-track-list";
import { FilterNoResults } from "@/components/filter-no-results";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { SortMenu } from "@/components/sort-menu";
import { SELECTION_CHORDS } from "@/components/track-list/selection/selection-shortcuts";
import { toast } from "@/components/ui/toast";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { usePlaylist } from "@/lib/playlist-query";
import { matchesTrackFilter, parseTrackFilter } from "@/lib/track-filter";
import { getTracksById } from "@/lib/tracks-by-id";
import { playlistRows, sortRows } from "@/lib/track-sort";
import { useViewSort } from "@/lib/view-sort";
import { PlaylistHeader, PlaylistTopBar } from "@/pages/playlist/playlist-header";
import { TrackList } from "@/components/track-list/track-list";
import { TrackListSkeleton } from "@/components/track-list/track-list-skeleton";

export function PlaylistPage() {
  const navigate = useNavigate();
  const { playlistId } = useParams({ from: "/_app/playlists/$playlistId" });
  const playlist = usePlaylist(playlistId);

  useEffect(() => {
    if (playlist.data === null) {
      void navigate({ replace: true, to: "/" });

      return;
    }

    if (!playlist.error) return;

    toast.add({
      description: "Returning to Tracks.",
      priority: "high",
      title: "Could not open playlist",
      type: "error",
    });
    void navigate({ replace: true, to: "/" });
  }, [navigate, playlist.data, playlist.error]);

  if (playlist.data === undefined) return <PlaylistPageSkeleton playlistId={playlistId} />;

  if (playlist.data === null) return null;

  return <PlaylistContent key={playlist.data.id} playlist={playlist.data} />;
}

export function PlaylistContent({ playlist }: { playlist: PlaylistDetails }) {
  const library = useMusicLibrary();

  const [filterText, setFilterText] = useState("");
  const deferredFilterText = useDeferredValue(filterText);
  const filter = playlist.tracks.length > 0 ? parseTrackFilter(deferredFilterText) : null;
  const filterRef = useRef<FilterFieldHandle>(null);
  const source = { kind: "playlist", playlistId: playlist.id, title: playlist.title } as const;
  const [sort, updateSort] = useViewSort(source);
  const rows = playlistRows(playlist, getTracksById(library.tracks));
  const sorted = sortRows(source, rows, sort);
  const items = filter ? sorted.filter((row) => matchesTrackFilter(row.track, filter)) : sorted;

  const clearFilter = () => {
    setFilterText("");
    filterRef.current?.focus();
  };

  const header = (
    <PlaylistHeader
      filter={filter?.normalizedText ?? null}
      items={items}
      playlist={playlist}
      rows={sorted}
      sort={sort}
      trackArtworkUrls={rows.map((row) => row.track.artworkUrl)}
    />
  );

  return (
    <main className="relative flex min-h-0 flex-1 flex-col">
      <PlaylistTopBar>
        {playlist.tracks.length > 0 && (
          <>
            <FilterField
              aria-label={`Filter ${playlist.title}`}
              className="w-50"
              onValueChange={setFilterText}
              placeholder="Filter tracks"
              ref={filterRef}
              value={filterText}
            />
            <SortMenu onSortChange={updateSort} sort={sort} />
          </>
        )}
      </PlaylistTopBar>
      {playlist.tracks.length === 0 ? (
        <>
          {header}
          <EmptyTrackList title="No tracks yet">
            Right-click any track and choose Add to playlist, or press{" "}
            <span className="sr-only">{ariaKeyShortcuts(SELECTION_CHORDS.addToPlaylist)}</span>
            <ShortcutKeys chord={SELECTION_CHORDS.addToPlaylist} />.
          </EmptyTrackList>
        </>
      ) : (
        <TrackList
          caption={playlist.title}
          filter={filter?.normalizedText ?? null}
          header={header}
          selectionHeaderLayout="large"
          items={items}
          onSortChange={updateSort}
          sort={sort}
          source={source}
        >
          {filter && items.length === 0 && (
            <FilterNoResults
              filterText={filter.text}
              onClear={clearFilter}
              playlistTitle={playlist.title}
            />
          )}
        </TrackList>
      )}
    </main>
  );
}

export function PlaylistPageSkeleton({ playlistId }: { playlistId: number }) {
  const [sort] = useViewSort({ kind: "playlist", playlistId });

  return (
    <main aria-busy="true" aria-label="Loading playlist" className="flex min-h-0 flex-1 flex-col">
      <header aria-hidden="true" className="shrink-0">
        <span className="block h-13" />
        <span className="flex items-start gap-5 px-6 pt-1 pb-6">
          <span className="size-26 shrink-0 rounded-lg bg-control" />
          <span className="flex h-26 flex-1 flex-col gap-3">
            <span className="mt-1 h-4 w-50 rounded-sm bg-control" />
            <span className="h-2 w-30 rounded-xs bg-control" />
            <span className="mt-auto flex gap-2">
              <span className="h-7 w-17 rounded-md bg-control" />
              <span className="h-7 w-22 rounded-md bg-control" />
            </span>
          </span>
        </span>
      </header>
      <TrackListSkeleton sort={sort} />
    </main>
  );
}
