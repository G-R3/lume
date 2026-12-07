import {
  GearIcon,
  HeartIcon,
  MusicNotesIcon,
  PlusIcon,
  SidebarSimpleIcon,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import type { Track } from "@shared/library";
import {
  CommandPanel,
  CommandPanelRow,
  CommandPanelSearchRow,
  PlaylistRowCover,
} from "@/components/command-panel";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { TrackArtwork } from "@/components/track-artwork";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { usePlayback } from "@/hooks/use-playback";
import { usePlaylistCreation } from "@/hooks/use-playlist-creation";
import { useOpenSettings } from "@/hooks/use-settings";
import { type SearchCommand, searchCommands } from "@/lib/command-search";
import { formatArtists } from "@/lib/format-artist";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS } from "@/lib/keyboard-shortcuts";
import { type Destination, searchLibrary } from "@/lib/library-search";
import { cn } from "@/lib/utils";
import { getViewSort } from "@/lib/view-sort";

type SearchResult =
  | { kind: "track"; track: Track }
  | { kind: "destination"; destination: Destination }
  | { kind: "command"; command: SearchCommand };

type ResultGroup = { label: "Play" | "Go to" | "Commands"; rows: SearchResult[] };

const COMMAND_ICONS: Record<SearchCommand, ReactNode> = {
  newPlaylist: <PlusIcon aria-hidden="true" className="size-4" />,
  toggleSidebar: <SidebarSimpleIcon aria-hidden="true" className="size-4" />,
  toggleQueue: <SidebarSimpleIcon aria-hidden="true" className="size-4 -scale-x-100" />,
  openSettings: <GearIcon aria-hidden="true" className="size-4" />,
};

export function SearchPanel({
  onClose,
  onQueryChange,
  open,
  query,
  toggleQueue,
}: {
  onClose: () => void;
  onQueryChange: (query: string) => void;
  open: boolean;
  query: string;
  toggleQueue: () => void;
}) {
  return (
    <CommandPanel label="Search" onClose={onClose} open={open}>
      <SearchPanelContent
        onClose={onClose}
        onQueryChange={onQueryChange}
        query={query}
        toggleQueue={toggleQueue}
      />
    </CommandPanel>
  );
}

function SearchPanelContent({
  onClose,
  onQueryChange,
  query,
  toggleQueue,
}: {
  onClose: () => void;
  onQueryChange: (query: string) => void;
  query: string;
  toggleQueue: () => void;
}) {
  const library = useMusicLibrary();
  const { playNow } = usePlayback();
  const sidebar = useSidebar();
  const openPlaylistCreation = usePlaylistCreation();
  const openSettings = useOpenSettings();
  const navigate = useNavigate();
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const listId = useId();
  const results = searchLibrary(library, query);

  const allGroups: ResultGroup[] = [
    { label: "Play", rows: results.tracks.map((track) => ({ kind: "track", track })) },
    {
      label: "Go to",
      rows: results.destinations.map((destination) => ({ destination, kind: "destination" })),
    },
    {
      label: "Commands",
      rows: searchCommands(query).map((command) => ({ command, kind: "command" })),
    },
  ];

  const groups = allGroups.filter((group) => group.rows.length > 0);

  const rows = groups.flatMap((group) => group.rows);
  const highlighted = Math.min(highlightedIndex, rows.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;

  const runCommand: Record<SearchCommand, () => void> = {
    newPlaylist: () => openPlaylistCreation({ target: null }),
    toggleSidebar: sidebar.toggleSidebar,
    toggleQueue,
    openSettings: () => openSettings("folders"),
  };

  const goTo = (destination: Destination) => {
    if (destination.kind === "playlist") {
      void navigate({
        params: { playlistId: destination.playlist.id },
        to: "/playlists/$playlistId",
      });
    } else {
      void navigate({ to: destination.kind === "tracks" ? "/" : "/liked" });
    }
  };

  const choose = (row: SearchResult) => {
    onClose();

    if (row.kind === "track") playNow(row.track.id, getViewSort({ kind: "all-tracks" }));
    else if (row.kind === "destination") goTo(row.destination);
    else runCommand[row.command]();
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
      aria-keyshortcuts={
        row.kind === "command" ? ariaKeyShortcuts(GLOBAL_SHORTCUTS[row.command].chord) : undefined
      }
      highlighted={index === highlighted}
      id={optionId(index)}
      key={rowKey(row)}
      leading={rowLeading(row)}
      onChoose={() => choose(row)}
      onHighlight={() => setHighlightedIndex(index)}
    >
      {row.kind === "command" ? (
        <>
          <span className="min-w-0 flex-1 truncate">{GLOBAL_SHORTCUTS[row.command].label}</span>
          <Kbd className="px-1.5 font-sans tracking-[0.04em] tabular-nums" size="lg">
            <ShortcutKeys chord={GLOBAL_SHORTCUTS[row.command].chord} />
          </Kbd>
        </>
      ) : (
        <span className="flex min-w-0 gap-2">
          <span className="min-w-0 truncate" dir="auto">
            {row.kind === "track" ? row.track.title : destinationTitle(row.destination)}
          </span>
          {(row.kind === "track" || row.destination.kind === "playlist") && (
            <span className="min-w-0 truncate text-secondary" dir="auto">
              {row.kind === "track" ? formatArtists(row.track.artists) : "Playlist"}
            </span>
          )}
        </span>
      )}
    </CommandPanelRow>
  );

  return (
    <>
      <CommandPanelSearchRow
        activeOptionId={highlighted >= 0 ? optionId(highlighted) : undefined}
        isExpanded
        label="Search tracks, playlists and commands"
        listId={listId}
        onKeyDown={handleKeyDown}
        onQueryChange={(text) => {
          setHighlightedIndex(0);
          onQueryChange(text);
        }}
        placeholder="Search tracks, playlists and commands"
        query={query}
      />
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
          groups.map((group, groupIndex) => {
            const start = groups
              .slice(0, groupIndex)
              .reduce((count, previous) => count + previous.rows.length, 0);

            return (
              <div
                aria-label={group.label}
                className="flex flex-col"
                key={group.label}
                role="group"
              >
                <p
                  aria-hidden="true"
                  className={cn(
                    "flex shrink-0 items-center px-2.5 text-meta text-secondary",
                    groupIndex === 0 ? "h-7" : "h-8 pt-1",
                  )}
                >
                  {group.label}
                </p>
                {group.rows.map((row, index) => renderRow(row, start + index))}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

function destinationTitle(destination: Destination) {
  return destination.kind === "playlist" ? destination.playlist.title : destination.title;
}

function rowKey(row: SearchResult) {
  if (row.kind === "track") return `track-${row.track.id}`;

  if (row.kind === "command") return `command-${row.command}`;

  return row.destination.kind === "playlist"
    ? `playlist-${row.destination.playlist.id}`
    : row.destination.kind;
}

function rowLeading(row: SearchResult) {
  if (row.kind === "track") {
    return <TrackArtwork artworkUrl={row.track.artworkUrl} className="size-6 rounded-sm" />;
  }

  if (row.kind === "command") return COMMAND_ICONS[row.command];

  if (row.destination.kind === "playlist") {
    return <PlaylistRowCover playlistId={row.destination.playlist.id} />;
  }

  return row.destination.kind === "tracks" ? (
    <MusicNotesIcon aria-hidden="true" className="size-4" />
  ) : (
    <HeartIcon aria-hidden="true" className="size-4" />
  );
}
