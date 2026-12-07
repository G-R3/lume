import {
  GearIcon,
  HeartIcon,
  MusicNotesIcon,
  PlusIcon,
  SidebarSimpleIcon,
} from "@phosphor-icons/react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Track } from "@shared/library";
import { PlaylistRowCover } from "@/components/playlist-row-cover";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { TrackArtwork } from "@/components/track-artwork";
import { Dialog, DialogContent } from "@/components/ui/dialog";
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

type ResultGroup = { label: "Play" | "Go to" | "Commands"; items: SearchResult[] };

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
    <Dialog
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      open={open}
    >
      <DialogContent
        aria-label="Search"
        className="top-33 max-h-[calc(100vh-164px)] w-140 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
      >
        <SearchPanelContent
          onClose={onClose}
          onQueryChange={onQueryChange}
          query={query}
          toggleQueue={toggleQueue}
        />
      </DialogContent>
    </Dialog>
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
  const results = searchLibrary(library, query);

  const allGroups: ResultGroup[] = [
    { label: "Play", items: results.tracks.map((track) => ({ kind: "track", track })) },
    {
      label: "Go to",
      items: results.destinations.map((destination) => ({ destination, kind: "destination" })),
    },
    {
      label: "Commands",
      items: searchCommands(query).map((command) => ({ command, kind: "command" })),
    },
  ];

  const groups = allGroups.filter((group) => group.items.length > 0);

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

  return (
    <Autocomplete.Root
      autoHighlight="always"
      filter={null}
      inline
      items={groups}
      keepHighlight
      onValueChange={(value, details) => {
        if (details.reason !== "item-press") onQueryChange(value);
      }}
      open
      value={query}
    >
      <div className="flex h-13 shrink-0 items-center gap-3 px-[18px]">
        <Autocomplete.Input
          aria-label="Search tracks, playlists and commands"
          className="h-5 min-w-0 flex-1 bg-transparent text-[15px]/5 text-primary outline-none placeholder:text-secondary"
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
              event.preventBaseUIHandler();
            }
          }}
          placeholder="Search tracks, playlists and commands"
          spellCheck={false}
        />
      </div>
      <Autocomplete.List
        aria-label="Search results"
        className="flex min-h-0 flex-col overflow-y-auto overscroll-contain border-t border-separator p-2"
      >
        {groups.map((group, groupIndex) => (
          <Autocomplete.Group className="flex flex-col" items={group.items} key={group.label}>
            <Autocomplete.GroupLabel
              className={cn(
                "flex shrink-0 items-center px-2.5 text-meta text-secondary",
                groupIndex === 0 ? "h-7" : "h-8 pt-1",
              )}
            >
              {group.label}
            </Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(row: SearchResult) => (
                <Autocomplete.Item
                  aria-keyshortcuts={
                    row.kind === "command"
                      ? ariaKeyShortcuts(GLOBAL_SHORTCUTS[row.command].chord)
                      : undefined
                  }
                  className="flex h-10 shrink-0 cursor-default items-center gap-3 rounded-sm px-2.5 text-body text-primary select-none data-highlighted:bg-overlay-selected"
                  key={rowKey(row)}
                  onClick={() => choose(row)}
                  value={row}
                >
                  <span className="grid size-6 shrink-0 place-items-center">{rowLeading(row)}</span>
                  {row.kind === "command" ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        {GLOBAL_SHORTCUTS[row.command].label}
                      </span>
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
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        ))}
        <Autocomplete.Empty>
          <p className="flex h-10 shrink-0 items-center px-2.5 text-body text-secondary">
            No results for “{query.trim()}”
          </p>
        </Autocomplete.Empty>
      </Autocomplete.List>
    </Autocomplete.Root>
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
