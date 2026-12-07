import {
  ArrowElbowDownRightIcon,
  HeartBreakIcon,
  HeartIcon,
  type Icon,
  ListPlusIcon,
  MinusCircleIcon,
  PlaylistIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import type { BaseUIEvent } from "@base-ui/react/types";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import type { PlaylistSummary } from "@shared/library";
import { PlaylistCoverArtwork } from "@/components/playlist-cover-artwork";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { TrackArtwork } from "@/components/track-artwork";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { formatTrackCount } from "@/lib/format-track-count";
import {
  ariaKeyShortcuts,
  type Chord,
  matchesChord,
  type PlatformChord,
} from "@/lib/keyboard-shortcuts";
import { playlistCover } from "@/lib/playlist-cover";
import { filterPlaylists } from "@/lib/playlist-filter";
import { usePlaylist } from "@/lib/playlist-query";
import { getTracksById } from "@/lib/tracks-by-id";
import { cn } from "@/lib/utils";
import {
  isSingleTrackAction,
  type TrackAction,
} from "@/components/track-list/actions/track-actions";
import type {
  CommandMenuEvent,
  CommandMenuState,
} from "@/components/track-list/selection/command-menu-state";
import {
  matchSelectionShortcut,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

type OpenCommandMenu = Extract<CommandMenuState, { kind: "open" }>;

type MenuAction =
  | "playNext"
  | "addToQueue"
  | "addToPlaylist"
  | "createPlaylist"
  | "like"
  | "removeFromPlaylist";

type MenuRow =
  | { kind: "action"; action: MenuAction; label: string; icon: Icon }
  | { kind: "playlist"; playlist: PlaylistSummary; chord: Chord | null }
  | { kind: "create"; label: string };

const PLAYLIST_CHORDS: readonly Chord[] = Array.from({ length: 9 }, (_, index) => ({
  key: String(index + 1),
  mod: true,
}));

export function CommandMenu({
  canQueue,
  dispatch,
  playlistTitle,
  run,
  state,
}: {
  canQueue: boolean;
  dispatch: (event: CommandMenuEvent) => void;
  playlistTitle: string | null;
  run: (action: TrackAction) => void;
  state: CommandMenuState;
}) {
  const [lastOpen, setLastOpen] = useState<OpenCommandMenu | null>(null);

  if (state.kind === "open" && state !== lastOpen) setLastOpen(state);

  const shown = state.kind === "open" ? state : lastOpen;

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) dispatch({ type: "close" });
      }}
      open={state.kind === "open"}
    >
      <DialogContent
        aria-label="Command menu"
        className="top-33 max-h-[calc(100vh-164px)] w-140 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
      >
        {shown && (
          <CommandMenuPanel
            canQueue={canQueue}
            dispatch={dispatch}
            menu={shown}
            playlistTitle={playlistTitle}
            run={run}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CommandMenuPanel({
  canQueue,
  dispatch,
  menu,
  playlistTitle,
  run,
}: {
  canQueue: boolean;
  dispatch: (event: CommandMenuEvent) => void;
  menu: OpenCommandMenu;
  playlistTitle: string | null;
  run: (action: TrackAction) => void;
}) {
  const { playlists } = useMusicLibrary();
  const [menuAtOpen] = useState(menu);
  const { query, step, target } = menu;
  const trimmedQuery = query.trim();
  const allLiked = target.entries.every((entry) => entry.liked);

  const actionRows: Extract<MenuRow, { kind: "action" }>[] = [];

  if (canQueue) {
    actionRows.push(
      { action: "playNext", icon: ArrowElbowDownRightIcon, kind: "action", label: "Play next" },
      { action: "addToQueue", icon: ListPlusIcon, kind: "action", label: "Add to queue" },
    );
  }

  actionRows.push(
    { action: "addToPlaylist", icon: PlaylistIcon, kind: "action", label: "Add to playlist…" },
    {
      action: "createPlaylist",
      icon: PlusIcon,
      kind: "action",
      label: "New playlist from selection…",
    },
    allLiked
      ? { action: "like", icon: HeartBreakIcon, kind: "action", label: "Unlike" }
      : { action: "like", icon: HeartIcon, kind: "action", label: "Like" },
  );

  if (playlistTitle !== null) {
    actionRows.push({
      action: "removeFromPlaylist",
      icon: MinusCircleIcon,
      kind: "action",
      label: `Remove from ${playlistTitle}`,
    });
  }

  const playlistRows: Extract<MenuRow, { kind: "playlist" }>[] = filterPlaylists(
    playlists,
    query,
  ).map(({ playlist }, index) => ({
    chord: PLAYLIST_CHORDS[index] ?? null,
    kind: "playlist",
    playlist,
  }));

  const createRow: MenuRow = {
    kind: "create",
    label: trimmedQuery ? `New playlist “${trimmedQuery}”…` : "New playlist…",
  };

  const rows: MenuRow[] =
    step === "actions"
      ? actionRows.filter((row) => row.label.toLowerCase().includes(trimmedQuery.toLowerCase()))
      : [...playlistRows, createRow];

  const runAndClose = (action: TrackAction) => {
    dispatch({ type: "close" });
    run(action);
  };

  const createPlaylist = () =>
    runAndClose({
      kind: "createPlaylist",
      target,
      title: step === "playlists" && trimmedQuery ? trimmedQuery : undefined,
    });

  const runAction = (action: MenuAction) => {
    if (action === "addToPlaylist") dispatch({ type: "showPlaylists" });
    else if (action === "createPlaylist") createPlaylist();
    else runAndClose({ kind: action, target });
  };

  const choose = (row: MenuRow) => {
    if (row.kind === "action") runAction(row.action);
    else if (row.kind === "create") createPlaylist();
    else {
      runAndClose({
        destination: { playlistId: row.playlist.id, title: row.playlist.title },
        kind: "addToPlaylist",
        target,
      });
    }
  };

  const handleKeyDown = (event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.preventBaseUIHandler();

      return;
    }

    const shortcut = matchSelectionShortcut(event, {
      playlist: playlistTitle !== null,
      queue: canQueue,
    });

    if (shortcut === "removeFromPlaylist" && query !== "") return;

    if (shortcut) {
      event.preventDefault();
      event.preventBaseUIHandler();

      if (event.repeat) return;

      if (shortcut !== "commandMenu" && !isSingleTrackAction(shortcut)) runAction(shortcut);

      return;
    }

    const pickedRow =
      step === "playlists" &&
      playlistRows.find((row) => row.chord && matchesChord(row.chord, event));

    if (pickedRow) {
      event.preventDefault();
      event.preventBaseUIHandler();

      if (!event.repeat) choose(pickedRow);

      return;
    }

    if (event.key === "Backspace" && query === "" && step === "playlists") {
      dispatch({ type: "back" });
    }
  };

  const renderRow = (row: MenuRow, index: number) => (
    <CommandMenuRow
      chord={rowChord(row)}
      index={index}
      isDanger={row.kind === "action" && row.action === "removeFromPlaylist"}
      key={
        row.kind === "playlist" ? row.playlist.id : row.kind === "action" ? row.action : "create"
      }
      label={row.kind === "playlist" ? row.playlist.title : row.label}
      onChoose={() => choose(row)}
      row={row}
    >
      {row.kind === "playlist" ? (
        <PlaylistRowCover playlistId={row.playlist.id} />
      ) : row.kind === "create" ? (
        <PlusIcon aria-hidden="true" className="size-4 text-secondary" />
      ) : (
        <row.icon aria-hidden="true" className="size-4" />
      )}
    </CommandMenuRow>
  );

  return (
    <Autocomplete.Root
      autoHighlight="always"
      filter={null}
      inline
      items={rows}
      keepHighlight
      key={step}
      onValueChange={(value, details) => {
        if (details.reason !== "item-press") dispatch({ query: value, type: "type" });
      }}
      open
      value={query}
    >
      <div className="flex h-13 shrink-0 items-center gap-3 border-b border-separator px-[18px]">
        <SelectionChip target={target} />
        <Autocomplete.Input
          aria-label={step === "actions" ? "Search or choose an action" : "Add to playlist"}
          autoFocus={menu !== menuAtOpen}
          className="h-5 min-w-0 flex-1 bg-transparent text-[15px]/5 text-primary outline-none placeholder:text-secondary"
          onKeyDown={handleKeyDown}
          placeholder={step === "actions" ? "Search or choose an action" : "Add to playlist…"}
          spellCheck={false}
        />
      </div>
      <Autocomplete.List
        aria-label={step === "actions" ? "Actions" : "Playlists"}
        className="flex min-h-0 flex-col"
      >
        {step === "actions" ? (
          <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain p-2">
            {rows.map(renderRow)}
            <Autocomplete.Empty>
              <p className="flex h-10 items-center px-2.5 text-body text-secondary">
                No actions found
              </p>
            </Autocomplete.Empty>
          </div>
        ) : (
          <>
            {playlistRows.length > 0 && (
              <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain p-2">
                {playlistRows.map(renderRow)}
              </div>
            )}
            <div className="shrink-0 border-t border-separator p-2 first:border-t-0" role="none">
              {renderRow(createRow, playlistRows.length)}
            </div>
          </>
        )}
      </Autocomplete.List>
    </Autocomplete.Root>
  );
}

function rowChord(row: MenuRow): PlatformChord | null {
  if (row.kind === "playlist") return row.chord;

  if (row.kind === "create") return SELECTION_CHORDS.createPlaylist;

  return SELECTION_CHORDS[row.action];
}

function CommandMenuRow({
  children,
  chord,
  index,
  isDanger,
  label,
  onChoose,
  row,
}: {
  children: ReactNode;
  chord: PlatformChord | null;
  index: number;
  isDanger: boolean;
  label: string;
  onChoose: () => void;
  row: MenuRow;
}) {
  return (
    <Autocomplete.Item
      aria-keyshortcuts={chord ? ariaKeyShortcuts(chord) : undefined}
      className={cn(
        "flex h-10 shrink-0 cursor-default items-center gap-3 rounded-sm px-2.5 text-body text-primary select-none data-highlighted:bg-overlay-selected",
        isDanger && "text-danger",
      )}
      index={index}
      onClick={onChoose}
      value={row}
    >
      <span className="grid size-6 shrink-0 place-items-center">{children}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {chord && (
        <Kbd className="px-1.5 font-sans tracking-[0.04em] tabular-nums" size="lg">
          <ShortcutKeys chord={chord} />
        </Kbd>
      )}
    </Autocomplete.Item>
  );
}

function PlaylistRowCover({ playlistId }: { playlistId: number }) {
  const { tracks } = useMusicLibrary();
  const playlist = usePlaylist(playlistId).data;
  const tracksById = getTracksById(tracks);

  const cover = playlistCover(
    playlist?.tracks.map((entry) => tracksById.get(entry.trackId)?.artworkUrl ?? null) ?? [],
  );

  return <PlaylistCoverArtwork cover={cover} size="row" />;
}

function SelectionChip({ target }: { target: ActionTarget }) {
  return (
    <span className="flex h-6 shrink-0 items-center gap-1.5 rounded-md bg-separator pr-2 pl-[5px]">
      <span aria-hidden="true" className="relative h-3.5 w-6.5 shrink-0">
        {target.entries.slice(0, 3).map((entry, index) => (
          <TrackArtwork
            artworkUrl={entry.artworkUrl}
            className={cn(
              "absolute top-0 size-3.5 rounded-[2px]",
              index === 0 && "left-0",
              index === 1 && "left-1.5",
              index === 2 && "left-3",
            )}
            key={entry.sourceEntryId}
          />
        ))}
      </span>
      <span className="text-meta text-primary tabular-nums">
        {formatTrackCount(target.entries.length)}
      </span>
    </span>
  );
}
