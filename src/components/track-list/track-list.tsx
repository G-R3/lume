import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
} from "react";
import { usePlayback } from "@/hooks/use-playback";
import { useStartTrackDrag } from "@/hooks/use-track-drag";
import { isEditableElement, isInOverlay, matchesChord } from "@/lib/keyboard-shortcuts";
import type { PlayableSource } from "@/lib/queue/model";
import { sameSource, sessionSource } from "@/lib/queue/source";
import { showTruncatedText } from "@/lib/show-truncated-text";
import type { SortUpdate, TrackRow as TrackListItem, TrackSort } from "@/lib/track-sort";
import { isListBackgroundPointerDown } from "@/components/track-list/list-background-pointer";
import {
  CLOSED_COMMAND_MENU,
  type CommandMenuStep,
  reduceCommandMenu,
} from "@/components/track-list/selection/command-menu-state";
import { CommandMenu } from "@/components/track-list/selection/command-menu";
import {
  SelectionHeader,
  type SelectionHeaderLayout,
} from "@/components/track-list/selection/selection-header";
import {
  matchSelectionShortcut,
  SELECT_ALL_CHORD,
  type SelectionAction,
} from "@/components/track-list/selection/selection-shortcuts";
import {
  isSingleTrackAction,
  useTrackActions,
} from "@/components/track-list/actions/track-actions";
import { TrackListBody, type TrackListBodyHandle } from "@/components/track-list/track-list-body";
import { TrackListHead } from "@/components/track-list/track-list-head";
import { TrackRow, type TrackRowActions } from "@/components/track-list/track-row";
import {
  captureSelectionInDisplayedOrder,
  captureTargetForRow,
  type NavigationKey,
  type RowMenuTrigger,
  summarizeSelection,
  useTrackSelection,
} from "@/components/track-list/selection/track-selection";

type TrackListProps = {
  caption: string;
  items: readonly TrackListItem[];
  source: PlayableSource;
  filter: string | null;
  sort: TrackSort;
  onSortChange: (update: SortUpdate) => void;
  onReady?: (list: HTMLElement) => void;
  header: ReactNode;
  selectionHeaderLayout: SelectionHeaderLayout;
  children?: ReactNode;
};

const NAVIGATION_KEYS: ReadonlySet<string> = new Set<NavigationKey>([
  "ArrowDown",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
]);

function isNavigationKey(key: string): key is NavigationKey {
  return NAVIGATION_KEYS.has(key);
}

function rowOf(target: EventTarget) {
  return target instanceof Element ? target.closest("tr[data-entry-id]") : null;
}

export function TrackList({
  caption,
  items,
  source,
  filter,
  sort,
  onSortChange,
  onReady,
  header,
  selectionHeaderLayout,
  children,
}: TrackListProps) {
  const { activeSource, activeSourceEntryId, phase, playSourceEntry, queue } = usePlayback();

  const canQueue = queue !== null;
  const [selection, dispatchSelection] = useTrackSelection({ context: source, rows: items });
  const bodyRef = useRef<TrackListBodyHandle>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const listOwnsFocusRef = useRef(false);
  const { duplicatesDialog, run } = useTrackActions(source);
  const startTrackDrag = useStartTrackDrag();
  const playlistTitle = source.kind === "playlist" ? source.title : null;
  const isPlaylist = playlistTitle !== null;

  useLayoutEffect(() => {
    bodyRef.current?.scrollToTop();
  }, [sort]);

  const [commandMenu, dispatchCommandMenu] = useReducer(reduceCommandMenu, CLOSED_COMMAND_MENU);

  const openCommandMenu = (step: CommandMenuStep) => {
    const target = captureSelectionInDisplayedOrder(selection);

    if (target) dispatchCommandMenu({ step, target, type: "open" });
  };

  const runOnSelection = (kind: Exclude<SelectionAction, "addToPlaylist" | "commandMenu">) => {
    const target = captureSelectionInDisplayedOrder(selection);

    if (!target) return false;

    if (!isSingleTrackAction(kind)) run({ kind, target });
    else if (target.entries.length === 1) run({ entry: target.entries[0], kind });

    return true;
  };

  const playRowAt = (index: number) => {
    const item = items[index];

    if (!item?.track.available) return;

    playSourceEntry(sessionSource(source, items, filter, sort), item.sourceEntryId);
  };

  const { indexById, selectedIds, focusedId } = selection;
  const focusedIndex = focusedId === null ? -1 : (indexById.get(focusedId) ?? -1);
  const tabStopIndex = items.length ? Math.max(0, focusedIndex) : -1;
  const tabStopEntryId = items[tabStopIndex]?.sourceEntryId;
  const summary = summarizeSelection(selection);
  const selectedTarget = summary.count >= 2 ? captureSelectionInDisplayedOrder(selection) : null;
  const showsSelectionHeader = selectedTarget !== null;

  useEffect(() => {
    const followFocus = (event: FocusEvent) => {
      const target = event.target;

      if (!(target instanceof Element) || isInOverlay(target)) return;

      listOwnsFocusRef.current = regionRef.current?.contains(target) ?? false;
    };

    document.addEventListener("focusin", followFocus);

    return () => document.removeEventListener("focusin", followFocus);
  }, []);

  useLayoutEffect(() => {
    if (!listOwnsFocusRef.current || tabStopEntryId === undefined) return;

    const active = document.activeElement;
    const focusIsLost = !active || active === document.body;

    const focusIsOnAnotherRow =
      active instanceof HTMLTableRowElement &&
      regionRef.current?.contains(active) &&
      active.dataset.entryId !== String(tabStopEntryId);

    if (focusIsLost || focusIsOnAnotherRow) bodyRef.current?.focusRow(tabStopIndex, tabStopEntryId);
  }, [items, showsSelectionHeader, tabStopEntryId, tabStopIndex]);

  const isSelectedAt = (index: number) => {
    const item = items[index];

    return item !== undefined && selectedIds.has(item.sourceEntryId);
  };

  const entryIdOfRow = (row: Element | null, region: Element) => {
    if (!(row instanceof HTMLTableRowElement) || !region.contains(row)) return null;

    const entryId = Number(row.dataset.entryId);

    return indexById.has(entryId) ? entryId : null;
  };

  const openMenu = (entryId: number, trigger: RowMenuTrigger) =>
    dispatchSelection({ entryId, trigger, type: "openMenu" });

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;

    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      !(target instanceof Element) ||
      !event.currentTarget.contains(target)
    ) {
      return;
    }

    const hasNoModifiers = !event.metaKey && !event.ctrlKey && !event.altKey;

    if (matchesChord(SELECT_ALL_CHORD, event) && !isEditableElement(target)) {
      event.preventDefault();
      dispatchSelection({ type: "selectAll" });

      return;
    }

    const shortcut = isEditableElement(target)
      ? null
      : matchSelectionShortcut(event, { playlist: isPlaylist, queue: canQueue });

    if (shortcut === "addToPlaylist") {
      if (!event.repeat && summary.count === 0) return;

      event.preventDefault();

      if (event.repeat) return;

      if (showsSelectionHeader) openCommandMenu("playlists");
      else dispatchSelection({ type: "openPlaylistPicker" });

      return;
    }

    if (shortcut === "commandMenu") {
      if (summary.count === 0) return;

      event.preventDefault();

      if (!event.repeat) openCommandMenu("actions");

      return;
    }

    if (shortcut) {
      if (event.repeat || runOnSelection(shortcut)) event.preventDefault();

      return;
    }

    if (event.key === "Escape" && hasNoModifiers && !event.shiftKey) {
      if (isEditableElement(target) || selectedIds.size === 0) return;

      event.preventDefault();
      dispatchSelection({ type: "clear" });

      return;
    }

    const entryId = entryIdOfRow(target, event.currentTarget);

    if (entryId === null || !hasNoModifiers) return;

    if (
      (event.key === "ContextMenu" && !event.shiftKey) ||
      (event.key === "F10" && event.shiftKey)
    ) {
      event.preventDefault();
      openMenu(entryId, "overflow");

      return;
    }

    if (isNavigationKey(event.key)) {
      event.preventDefault();
      dispatchSelection({
        extend: event.shiftKey,
        fromEntryId: entryId,
        key: event.key,
        pageSize: bodyRef.current?.rowsPerPage() ?? 1,
        type: "navigate",
      });

      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      playRowAt(indexById.get(entryId) ?? -1);
    }
  };

  const handleGridClick = (event: MouseEvent<HTMLTableElement>) => {
    const entryId = entryIdOfRow(rowOf(event.target), event.currentTarget);

    if (entryId === null) return;

    const isMac = window.lume.isMac;

    if (isMac && event.ctrlKey && !event.metaKey) return;

    const isToggle = isMac ? event.metaKey : event.ctrlKey;

    dispatchSelection({
      entryId,
      intent: event.shiftKey ? "range" : isToggle ? "toggle" : "replace",
      type: "click",
    });
  };

  const handleGridDoubleClick = (event: MouseEvent<HTMLTableElement>) => {
    const entryId = entryIdOfRow(rowOf(event.target), event.currentTarget);

    if (entryId !== null) playRowAt(indexById.get(entryId) ?? -1);
  };

  const handleGridDragStart = (event: DragEvent<HTMLTableElement>) => {
    const entryId = entryIdOfRow(rowOf(event.target), event.currentTarget);
    const target = entryId === null ? null : captureTargetForRow(selection, entryId);

    if (!target) {
      event.preventDefault();

      return;
    }

    startTrackDrag(event, target, (destination) =>
      run({ destination, kind: "addToPlaylist", target }),
    );
  };

  // Every mounted row receives these actions. If they read `items`, the compiler rebuilds them on
  // every library change and a like re-renders every row.
  const rowActions: TrackRowActions = {
    closeMenu: (entryId, trigger) => dispatchSelection({ entryId, trigger, type: "closeMenu" }),
    openMenu,
    run,
    toggleLike: (entry) => run({ kind: "like", target: { context: source, entries: [entry] } }),
  };

  function renderTrackRow(index: number) {
    const item = items[index];

    const isActive =
      activeSourceEntryId === item.sourceEntryId &&
      activeSource !== null &&
      sameSource(source, activeSource);

    const isSelected = selectedIds.has(item.sourceEntryId);
    const menu = selection.menu?.entryId === item.sourceEntryId ? selection.menu : null;

    return (
      <TrackRow
        actions={rowActions}
        canQueue={canQueue}
        index={index}
        isActive={isActive}
        isSelected={isSelected}
        isSelectionEnd={isSelected && !isSelectedAt(index + 1)}
        isSelectionStart={isSelected && !isSelectedAt(index - 1)}
        isTabStop={item.sourceEntryId === tabStopEntryId}
        addedToListAt={item.addedToListAt}
        key={item.sourceEntryId}
        menuTarget={menu}
        playbackPhase={isActive ? phase : undefined}
        playlistTitle={playlistTitle}
        sourceEntryId={item.sourceEntryId}
        track={item.track}
      />
    );
  }

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onKeyDown={handleListKeyDown}
      ref={regionRef}
    >
      {selectedTarget ? (
        <SelectionHeader
          allLiked={summary.allLiked}
          canQueue={canQueue}
          duration={summary.duration}
          isEverythingSelected={summary.count === items.length}
          layout={selectionHeaderLayout}
          onAction={runOnSelection}
          onClear={() => dispatchSelection({ type: "clear" })}
          onOpenPlaylists={() => openCommandMenu("playlists")}
          onSelectAll={() => dispatchSelection({ type: "selectAll" })}
          playlistTitle={playlistTitle}
          target={selectedTarget}
        />
      ) : (
        header
      )}
      <div
        className="min-h-0 flex-1 scroll-pb-17 overflow-y-auto scroll-area-scrollbar scroll-mask-end [container-type:scroll-state]"
        data-scroll-container
        onPointerDown={(event) => {
          if (isListBackgroundPointerDown(event)) dispatchSelection({ type: "clear" });
        }}
      >
        <div className="pb-17">
          {items.length > 0 && (
            <table
              className="w-full table-fixed border-separate border-spacing-0 px-4 select-none [@container_scroll-state(scrollable:y)]:pr-1.5"
              onClick={handleGridClick}
              onDoubleClick={handleGridDoubleClick}
              onDragStart={handleGridDragStart}
              onPointerOver={showTruncatedText}
              aria-multiselectable="true"
              aria-rowcount={items.length + 1}
              role="grid"
            >
              <caption className="sr-only">{caption}</caption>
              <TrackListHead onSortChange={onSortChange} sort={sort} />
              <TrackListBody
                count={items.length}
                onReady={onReady}
                pinnedIndex={tabStopIndex}
                ref={bodyRef}
                renderRow={renderTrackRow}
              />
            </table>
          )}
          {children}
        </div>
      </div>
      <CommandMenu
        canQueue={canQueue}
        dispatch={dispatchCommandMenu}
        playlistTitle={playlistTitle}
        run={run}
        state={commandMenu}
      />
      {duplicatesDialog}
    </div>
  );
}
