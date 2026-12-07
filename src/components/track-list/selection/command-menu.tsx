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
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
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
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const listId = useId();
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

  const rows =
    step === "actions"
      ? actionRows.filter((row) => row.label.toLowerCase().includes(trimmedQuery.toLowerCase()))
      : [...playlistRows, createRow];

  const highlighted = Math.min(highlightedIndex, rows.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;

  const send = (event: CommandMenuEvent) => {
    setHighlightedIndex(0);
    dispatch(event);
  };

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
    if (action === "addToPlaylist") send({ type: "showPlaylists" });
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

  const highlight = (index: number) => {
    setHighlightedIndex(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;

    const shortcut = matchSelectionShortcut(event, {
      playlist: playlistTitle !== null,
      queue: canQueue,
    });

    if (shortcut === "removeFromPlaylist" && query !== "") return;

    if (shortcut) {
      event.preventDefault();

      if (event.repeat) return;

      if (shortcut !== "commandMenu" && !isSingleTrackAction(shortcut)) runAction(shortcut);

      return;
    }

    const pickedRow =
      step === "playlists" &&
      playlistRows.find((row) => row.chord && matchesChord(row.chord, event));

    if (pickedRow) {
      event.preventDefault();

      if (!event.repeat) choose(pickedRow);

      return;
    }

    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && rows.length > 0) {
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

      if (highlighted >= 0) choose(rows[highlighted]);

      return;
    }

    if (event.key === "Backspace" && query === "" && step === "playlists") {
      send({ type: "back" });
    }
  };

  const renderRow = (row: MenuRow, index: number) => (
    <CommandMenuRow
      chord={rowChord(row)}
      highlighted={index === highlighted}
      id={optionId(index)}
      isDanger={row.kind === "action" && row.action === "removeFromPlaylist"}
      key={
        row.kind === "playlist" ? row.playlist.id : row.kind === "action" ? row.action : "create"
      }
      label={row.kind === "playlist" ? row.playlist.title : row.label}
      onChoose={() => choose(row)}
      onHighlight={() => setHighlightedIndex(index)}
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
    <>
      <div className="flex h-13 shrink-0 items-center gap-3 border-b border-separator px-[18px]">
        <SelectionChip target={target} />
        <input
          aria-activedescendant={highlighted >= 0 ? optionId(highlighted) : undefined}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded="true"
          aria-label={step === "actions" ? "Search or choose an action" : "Add to playlist"}
          className="h-5 min-w-0 flex-1 bg-transparent text-[15px]/5 text-primary outline-none placeholder:text-secondary"
          onChange={(event) => send({ query: event.target.value, type: "type" })}
          onKeyDown={handleKeyDown}
          placeholder={step === "actions" ? "Search or choose an action" : "Add to playlist…"}
          role="combobox"
          spellCheck={false}
          value={query}
        />
      </div>
      <div
        aria-label={step === "actions" ? "Actions" : "Playlists"}
        className="flex min-h-0 flex-col"
        id={listId}
        role="listbox"
      >
        {step === "actions" ? (
          <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain p-2">
            {rows.length > 0 ? (
              rows.map(renderRow)
            ) : (
              <p className="flex h-10 items-center px-2.5 text-body text-secondary">
                No actions found
              </p>
            )}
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
      </div>
    </>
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
  highlighted,
  id,
  isDanger,
  label,
  onChoose,
  onHighlight,
}: {
  children: ReactNode;
  chord: PlatformChord | null;
  highlighted: boolean;
  id: string;
  isDanger: boolean;
  label: string;
  onChoose: () => void;
  onHighlight: () => void;
}) {
  return (
    <div
      aria-keyshortcuts={chord ? ariaKeyShortcuts(chord) : undefined}
      aria-selected={highlighted}
      className={cn(
        "flex h-10 shrink-0 cursor-default items-center gap-3 rounded-sm px-2.5 text-body text-primary select-none aria-selected:bg-overlay-selected",
        isDanger && "text-danger",
      )}
      id={id}
      onClick={onChoose}
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={onHighlight}
      role="option"
    >
      <span className="grid size-6 shrink-0 place-items-center">{children}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {chord && (
        <Kbd className="px-1.5 font-sans tracking-[0.04em] tabular-nums" size="lg">
          <ShortcutKeys chord={chord} />
        </Kbd>
      )}
    </div>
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
