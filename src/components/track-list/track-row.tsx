import { ContextMenu } from "@base-ui/react/context-menu";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { memo, useState } from "react";
import type { Track } from "@shared/library";
import { LikeButton } from "@/components/like-button";
import { PlaybackPhaseIcon, TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatArtists } from "@/lib/format-artist";
import { formatAddedDate } from "@/lib/format-added-date";
import { formatDuration } from "@/lib/format-duration";
import type { PlaybackPhase } from "@/lib/playback-phase";
import { TRACK_UNAVAILABLE_LABELS } from "@/lib/source-presentation";
import { cn } from "@/lib/utils";
import type { TrackAction } from "@/components/track-list/actions/track-actions";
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

  const metadataColor = track.available ? "text-secondary" : "text-disabled";

  return (
    <ContextMenu.Root {...menuProps("context")}>
      <ContextMenu.Trigger
        render={
          <tr
            aria-current={isActive ? "true" : undefined}
            aria-rowindex={index + 2}
            aria-selected={isSelected}
            className={cn(
              "group/track-row cursor-default rounded-md focus-visible:-outline-offset-2 *:h-12",
              isSelected
                ? "*:bg-selected"
                : "hover:*:bg-hover *:first:rounded-l-md *:last:rounded-r-md",
              isSelectionStart && "*:first:rounded-tl-lg *:last:rounded-tr-lg",
              isSelectionEnd && "*:first:rounded-bl-lg *:last:rounded-br-lg",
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
        <td className={cn("pl-2 text-body tabular-nums", metadataColor)}>
          {playbackPhase && playbackPhase.kind !== "stopped" ? (
            <PlaybackPhaseIcon className="size-3.5" phase={playbackPhase} />
          ) : (
            <span aria-hidden={playlistTitle === null ? "true" : undefined}>{index + 1}</span>
          )}
        </td>
        <td>
          <div className="flex min-w-0 items-center gap-3">
            <TrackArtwork
              artworkUrl={track.artworkUrl}
              className={cn("size-8", !track.available && "opacity-disabled")}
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
              <span className="shrink-0 text-meta text-secondary">
                {TRACK_UNAVAILABLE_LABELS[track.unavailableReason]}
              </span>
            )}
            <div
              className="contents"
              onClick={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
            >
              <DropdownMenu {...menuProps("overflow")}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      aria-label={`More options for ${track.title}`}
                      className="opacity-0 group-hover/track-row:opacity-100 group-focus-visible/track-row:opacity-100 group-has-focus-visible/track-row:opacity-100 data-popup-open:opacity-100"
                      onMouseDown={(event) => event.preventDefault()}
                      size="icon-sm"
                      static
                      tabIndex={isTabStop ? 0 : -1}
                      variant="row-action"
                    />
                  }
                >
                  <DotsThreeIcon aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-w-80 inset-ring-0" finalFocus>
                  {menuItems}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </td>
        <td className={cn("hidden pl-4 @lg/page:table-cell", metadataColor)}>
          <p className="truncate text-left text-body" data-truncate dir="auto">
            {track.album || "Unknown album"}
          </p>
        </td>
        <td className={cn("hidden truncate pl-4 text-body @3xl/page:table-cell", metadataColor)}>
          {formatAddedDate(addedToListAt)}
        </td>
        <td
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <LikeButton
            className={cn(
              "-my-1 -ml-1.25 aria-pressed:text-primary",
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
        <td className={cn("pr-2 pl-4 text-right text-body tabular-nums", metadataColor)}>
          {formatDuration(track.duration)}
        </td>
      </ContextMenu.Trigger>
      <DropdownMenuContent className="max-w-80 inset-ring-0" finalFocus side="right" sideOffset={0}>
        {menuItems}
      </DropdownMenuContent>
    </ContextMenu.Root>
  );
});
