import { DotsThreeIcon } from "@phosphor-icons/react";
import { type KeyboardEvent, memo, useState } from "react";
import type { Track } from "@shared/library";
import { LikeButton } from "@/components/like-button";
import { PlaybackPhaseIcon, TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatArtists } from "@/lib/format-artist";
import { formatDuration } from "@/lib/format-duration";
import { formatShortDate } from "@/lib/format-short-date";
import { isEditableElement } from "@/lib/keyboard-shortcuts";
import type { PlaybackPhase } from "@/lib/playback-phase";
import { TRACK_UNAVAILABLE_LABELS } from "@/lib/source-presentation";
import { cn } from "@/lib/utils";
import {
  isSingleTrackAction,
  type TrackAction,
} from "@/components/track-list/actions/track-actions";
import { matchSelectionShortcut } from "@/components/track-list/selection/selection-shortcuts";
import { TRACK_COLUMNS } from "@/components/track-list/track-columns";
import { TrackRowMenuItems } from "@/components/track-list/track-row-menu-items";
import type {
  RowMenu,
  RowMenuTrigger,
  TargetEntry,
} from "@/components/track-list/selection/track-selection";

export type TrackRowActions = {
  closeMenu: (entryId: number, trigger: RowMenuTrigger) => void;
  openMenu: (entryId: number, trigger: RowMenuTrigger) => void;
  run: (action: TrackAction) => void;
  toggleLike: (entry: TargetEntry) => void;
};

type TrackRowProps = {
  actions: TrackRowActions;
  addedToListAt: number;
  canQueue: boolean;
  index: number;
  isActive: boolean;
  isSelected: boolean;
  isSelectionEnd: boolean;
  isSelectionStart: boolean;
  isTabStop: boolean;
  menuTarget: RowMenu | null;
  playbackPhase: PlaybackPhase | undefined;
  playlistTitle: string | null;
  sourceEntryId: number;
  track: Track;
};

export const TrackRow = memo(function TrackRow({
  actions,
  addedToListAt,
  canQueue,
  index,
  isActive,
  isSelected,
  isSelectionEnd,
  isSelectionStart,
  isTabStop,
  menuTarget,
  playbackPhase,
  playlistTitle,
  sourceEntryId,
  track,
}: TrackRowProps) {
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);

  const menuItems = menuTarget && (
    <TrackRowMenuItems
      canQueue={canQueue}
      menu={menuTarget}
      onClose={() => actions.closeMenu(sourceEntryId, menuTarget.trigger)}
      onPlaylistPickerOpenChange={setPlaylistPickerOpen}
      playlistPickerOpen={playlistPickerOpen}
      playlistTitle={playlistTitle}
      run={actions.run}
    />
  );

  const menuProps = (trigger: RowMenuTrigger) => ({
    onOpenChange: (open: boolean) => {
      if (open) actions.openMenu(sourceEntryId, trigger);
      else actions.closeMenu(sourceEntryId, trigger);
    },
    onOpenChangeComplete: (open: boolean) => {
      if (open && menuTarget?.opensPlaylistPicker) setPlaylistPickerOpen(true);
    },
    open: menuTarget?.open === true && menuTarget.trigger === trigger,
  });

  const runMenuShortcut = (event: KeyboardEvent<HTMLDivElement>) => {
    const { target } = event;

    if (
      !menuTarget ||
      event.nativeEvent.isComposing ||
      (target instanceof Element && isEditableElement(target))
    ) {
      return;
    }

    const action = matchSelectionShortcut(event, {
      playlist: playlistTitle !== null,
      queue: canQueue,
    });

    const isModifiedEnter =
      event.key === "Enter" && (event.altKey || event.ctrlKey || event.metaKey);

    if (action === "commandMenu" || (!action && !isModifiedEnter)) return;

    event.preventDefault();
    event.stopPropagation();

    if (!action || event.repeat) return;

    if (action === "addToPlaylist") {
      setPlaylistPickerOpen(true);

      return;
    }

    const { entries } = menuTarget.target;

    actions.closeMenu(sourceEntryId, menuTarget.trigger);

    if (!isSingleTrackAction(action)) actions.run({ kind: action, target: menuTarget.target });
    else if (entries.length === 1) actions.run({ entry: entries[0], kind: action });
  };

  const metadataColor = track.available ? "text-secondary" : "text-disabled";

  return (
    <ContextMenu {...menuProps("context")}>
      <ContextMenuTrigger
        render={
          <tr
            aria-current={isActive ? "true" : undefined}
            aria-rowindex={index + 2}
            aria-selected={isSelected}
            className={cn(
              "group/track-row cursor-default rounded-md focus-visible:-outline-offset-1 *:h-12",
              isSelected || menuTarget?.open ? "*:bg-selected" : "hover:*:bg-hover",
              (!isSelected || (isSelectionStart && isSelectionEnd)) &&
                "*:first:rounded-l-md *:last:rounded-r-md",
              isSelectionStart && !isSelectionEnd && "*:first:rounded-tl-lg *:last:rounded-tr-lg",
              isSelectionEnd && !isSelectionStart && "*:first:rounded-bl-lg *:last:rounded-br-lg",
            )}
            data-entry-id={sourceEntryId}
            draggable
            onMouseDown={(event) => {
              if (event.detail > 1) event.preventDefault();
            }}
            tabIndex={isTabStop ? 0 : -1}
          />
        }
      >
        <td className={cn(TRACK_COLUMNS.number.className, "text-body tabular-nums", metadataColor)}>
          {playbackPhase && playbackPhase.kind !== "stopped" ? (
            <PlaybackPhaseIcon className="size-3.5" phase={playbackPhase} />
          ) : (
            <span aria-hidden={playlistTitle === null ? "true" : undefined}>{index + 1}</span>
          )}
        </td>
        <td className={TRACK_COLUMNS.title.className}>
          <div className="flex min-w-0 items-center gap-3">
            <TrackArtwork
              artworkUrl={track.artworkUrl}
              className={cn("size-8", !track.available && "opacity-35")}
            />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate text-left text-body",
                  !track.available
                    ? "text-secondary"
                    : isActive
                      ? "font-medium text-accent"
                      : "text-primary",
                )}
                data-truncate
                dir="auto"
              >
                {track.title}
              </p>
              <p
                className={cn("truncate text-left text-meta", metadataColor)}
                data-truncate
                dir="auto"
              >
                {formatArtists(track.artists)}
              </p>
            </div>
            {track.unavailableReason && (
              <span className="shrink-0 pl-1 text-body text-secondary @lg/page:hidden">
                {TRACK_UNAVAILABLE_LABELS[track.unavailableReason]}
              </span>
            )}
          </div>
        </td>
        <td
          className={cn(
            TRACK_COLUMNS.album.className,
            track.unavailableReason ? "text-secondary" : metadataColor,
          )}
        >
          <p className="truncate text-left text-body" data-truncate dir="auto">
            {track.unavailableReason
              ? TRACK_UNAVAILABLE_LABELS[track.unavailableReason]
              : track.album || "Unknown album"}
          </p>
        </td>
        <td className={cn(TRACK_COLUMNS.added.className, "truncate text-body text-secondary")}>
          {formatShortDate(addedToListAt, Date.now())}
        </td>
        <td
          className={TRACK_COLUMNS.like.className}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <LikeButton
            className={cn(
              "-my-1 -ml-1.25 flex aria-pressed:text-primary",
              track.likedAt === null &&
                "opacity-0 group-hover/track-row:opacity-100 group-focus-visible/track-row:opacity-100 group-has-focus-visible/track-row:opacity-100",
            )}
            label={track.likedAt === null ? `Like ${track.title}` : `Unlike ${track.title}`}
            liked={track.likedAt !== null}
            onToggle={() =>
              actions.toggleLike({
                artworkUrl: track.artworkUrl,
                liked: track.likedAt !== null,
                sourceEntryId,
                title: track.title,
                trackId: track.id,
              })
            }
            tabIndex={isTabStop ? 0 : -1}
          />
        </td>
        <td
          className={cn(TRACK_COLUMNS.duration.className, "text-body tabular-nums", metadataColor)}
        >
          {formatDuration(track.duration)}
        </td>
        <td
          className={TRACK_COLUMNS.more.className}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <DropdownMenu {...menuProps("overflow")}>
            <DropdownMenuTrigger
              render={
                <Button
                  aria-label={`More options for ${track.title}`}
                  className="ml-auto flex opacity-0 group-hover/track-row:opacity-100 group-focus-visible/track-row:opacity-100 group-has-focus-visible/track-row:opacity-100 group-aria-selected/track-row:opacity-100 data-popup-open:opacity-100 aria-expanded:bg-transparent aria-expanded:text-secondary"
                  onMouseDown={(event) => event.preventDefault()}
                  size="icon"
                  static
                  tabIndex={isTabStop ? 0 : -1}
                  variant="ghost"
                />
              }
            >
              <DotsThreeIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-60"
              finalFocus
              onKeyDownCapture={runMenuShortcut}
            >
              {menuItems}
            </DropdownMenuContent>
          </DropdownMenu>
        </td>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-60" finalFocus onKeyDownCapture={runMenuShortcut}>
        {menuItems}
      </ContextMenuContent>
    </ContextMenu>
  );
});
