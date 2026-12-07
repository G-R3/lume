import { useNavigate } from "@tanstack/react-router";
import { type KeyboardEvent, useId, useState } from "react";
import type { PlaylistSummary, Track } from "@shared/library";
import {
  CommandPanel,
  CommandPanelRow,
  CommandPanelSearchRow,
  PlaylistRowCover,
} from "@/components/command-panel";
import { TrackArtwork } from "@/components/track-artwork";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { usePlayback } from "@/hooks/use-playback";
import { formatArtists } from "@/lib/format-artist";
import { searchLibrary } from "@/lib/library-search";
import { getViewSort } from "@/lib/view-sort";

type SearchResult =
  | { kind: "track"; track: Track }
  | { kind: "playlist"; playlist: PlaylistSummary };

export function SearchPanel({
  onClose,
  onQueryChange,
  open,
  query,
}: {
  onClose: () => void;
  onQueryChange: (query: string) => void;
  open: boolean;
  query: string;
}) {
  return (
    <CommandPanel label="Search" onClose={onClose} open={open}>
      <SearchPanelContent onClose={onClose} onQueryChange={onQueryChange} query={query} />
    </CommandPanel>
  );
}

function SearchPanelContent({
  onClose,
  onQueryChange,
  query,
}: {
  onClose: () => void;
  onQueryChange: (query: string) => void;
  query: string;
}) {
  const library = useMusicLibrary();
  const { playNow } = usePlayback();
  const navigate = useNavigate();
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const listId = useId();
  const results = searchLibrary(library, query);
  const hasQuery = query.trim() !== "";

  const rows: SearchResult[] = [
    ...results.tracks.map((track) => ({ kind: "track" as const, track })),
    ...results.playlists.map((playlist) => ({ kind: "playlist" as const, playlist })),
  ];

  const highlighted = Math.min(highlightedIndex, rows.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;

  const choose = (row: SearchResult) => {
    onClose();

    if (row.kind === "track") playNow(row.track.id, getViewSort({ kind: "all-tracks" }));
    else void navigate({ params: { playlistId: row.playlist.id }, to: "/playlists/$playlistId" });
  };

  const highlight = (index: number) => {
    setHighlightedIndex(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229 || rows.length === 0) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();

      const offset = event.key === "ArrowDown" ? 1 : -1;

      highlight((highlighted + offset + rows.length) % rows.length);

      return;
    }

    if (
      event.key === "Enter" &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey
    ) {
      event.preventDefault();
      choose(rows[highlighted]);
    }
  };

  const renderRow = (row: SearchResult, index: number) => (
    <CommandPanelRow
      highlighted={index === highlighted}
      id={optionId(index)}
      key={row.kind === "track" ? `track-${row.track.id}` : `playlist-${row.playlist.id}`}
      leading={
        row.kind === "track" ? (
          <TrackArtwork artworkUrl={row.track.artworkUrl} className="size-6 rounded-sm" />
        ) : (
          <PlaylistRowCover playlistId={row.playlist.id} />
        )
      }
      onChoose={() => choose(row)}
      onHighlight={() => setHighlightedIndex(index)}
    >
      <span className="flex min-w-0 gap-2">
        <span className="min-w-0 truncate" dir="auto">
          {row.kind === "track" ? row.track.title : row.playlist.title}
        </span>
        <span className="min-w-0 truncate text-secondary" dir="auto">
          {row.kind === "track" ? formatArtists(row.track.artists) : "Playlist"}
        </span>
      </span>
    </CommandPanelRow>
  );

  return (
    <>
      <CommandPanelSearchRow
        activeOptionId={hasQuery && highlighted >= 0 ? optionId(highlighted) : undefined}
        isExpanded={hasQuery}
        label="Search tracks and playlists"
        listId={listId}
        onKeyDown={handleKeyDown}
        onQueryChange={(text) => {
          setHighlightedIndex(0);
          onQueryChange(text);
        }}
        placeholder="Search tracks and playlists"
        query={query}
      />
      {hasQuery && (
        <div
          aria-label="Search results"
          className="flex min-h-0 flex-col overflow-y-auto overscroll-contain border-t border-separator p-2"
          id={listId}
          role="listbox"
        >
          {rows.length === 0 ? (
            <p className="flex h-10 shrink-0 items-center px-2.5 text-body text-secondary">
              No results for “{query.trim()}”
            </p>
          ) : (
            <>
              {results.tracks.length > 0 && (
                <div aria-label="Play" className="flex flex-col" role="group">
                  <p
                    aria-hidden="true"
                    className="flex h-7 shrink-0 items-center px-2.5 text-meta text-secondary"
                  >
                    Play
                  </p>
                  {rows.slice(0, results.tracks.length).map(renderRow)}
                </div>
              )}
              {results.playlists.length > 0 && (
                <div aria-label="Go to" className="flex flex-col" role="group">
                  <p
                    aria-hidden="true"
                    className="flex h-8 shrink-0 items-center px-2.5 pt-1 text-meta text-secondary"
                  >
                    Go to
                  </p>
                  {rows
                    .slice(results.tracks.length)
                    .map((row, index) => renderRow(row, results.tracks.length + index))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
