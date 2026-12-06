import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import type { PlaylistDetails } from "@shared/library";
import { FilterField, type FilterFieldHandle } from "@/components/filter-field";
import { FilterNoResults } from "@/components/filter-no-results";
import { buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { playlistCover } from "@/lib/playlist-cover";
import { usePlaylist } from "@/lib/playlist-query";
import { matchesTrackFilter, parseTrackFilter } from "@/lib/track-filter";
import { getTracksById } from "@/lib/tracks-by-id";
import { playlistRows, sortRows } from "@/lib/track-sort";
import { useViewSort } from "@/lib/view-sort";
import { PlaylistHeader } from "@/pages/playlist/playlist-header";
import { TrackList } from "@/components/track-list/track-list";
import { TrackListSkeleton } from "@/components/track-list/track-list-skeleton";
import { cn } from "@/lib/utils";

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
  const [sort, stepSort] = useViewSort(source);
  const rows = playlistRows(playlist, getTracksById(library.tracks));
  const sorted = sortRows(source, rows, sort);
  const items = filter ? sorted.filter((row) => matchesTrackFilter(row.track, filter)) : sorted;

  const clearFilter = () => {
    setFilterText("");
    filterRef.current?.focus();
  };

  return (
    <main className="relative flex min-h-0 flex-1 flex-col">
      <PlaylistHeader
        cover={playlistCover(rows.map((row) => row.track.artworkUrl))}
        filter={filter?.normalizedText ?? null}
        filterField={
          playlist.tracks.length > 0 && (
            <FilterField
              aria-label={`Filter ${playlist.title}`}
              className="w-50"
              onValueChange={setFilterText}
              placeholder="Filter tracks"
              ref={filterRef}
              value={filterText}
            />
          )
        }
        items={items}
        onStepSort={stepSort}
        playlist={playlist}
        sort={sort}
      />
      {playlist.tracks.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-6 pt-18" data-slot="playlist-empty">
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-heading font-semibold text-primary">No tracks yet</h2>
            <p className="text-body/4.5 text-secondary">
              Open a track’s menu and choose Add to playlist.
            </p>
          </div>
          <Link className={cn(buttonVariants({ variant: "secondary" }), "h-7")} to="/">
            Browse tracks
          </Link>
        </div>
      ) : (
        <TrackList
          caption={playlist.title}
          filter={filter?.normalizedText ?? null}
          items={items}
          onStepSort={stepSort}
          sort={sort}
          source={source}
        >
          {filter && items.length === 0 && (
            <FilterNoResults filterText={filter.text} onClear={clearFilter} />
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
