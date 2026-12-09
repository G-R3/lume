import {
  ArrowElbowDownRightIcon,
  DotsThreeIcon,
  HeartBreakIcon,
  HeartIcon,
  type Icon,
  ListPlusIcon,
  PlaylistIcon,
} from "@phosphor-icons/react";
import { useRef } from "react";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatTrackCount } from "@/lib/format-track-count";
import { formatHoursAndMinutes } from "@/lib/format-track-total";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { cn } from "@/lib/utils";
import { SelectionMenuShortcut } from "@/components/track-list/selection/selection-menu-shortcut";
import {
  type SelectionAction,
  SELECT_ALL_CHORD,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

export type SelectionHeaderLayout = "compact" | "large";

type HeaderAction = Exclude<
  SelectionAction,
  "addToPlaylist" | "commandMenu" | "showDetails" | "showInFolder"
>;

type SelectionHeaderProps = {
  allLiked: boolean;
  canQueue: boolean;
  isEverythingSelected: boolean;
  layout: SelectionHeaderLayout;
  onAction: (action: HeaderAction) => void;
  onClear: () => void;
  onOpenPlaylists: () => void;
  onSelectAll: () => void;
  playlistTitle: string | null;
  target: ActionTarget;
  duration: number;
};

export function SelectionHeader(props: SelectionHeaderProps) {
  const { duration, isEverythingSelected, layout, onSelectAll, target } = props;
  const isLibraryVisible = useSidebar().open;
  const title = formatTrackCount(target.entries.length);
  const artworkUrls = target.entries.slice(0, 3).map((entry) => entry.artworkUrl);

  const details = (
    <p className="flex min-w-0 items-center gap-2 text-body/4.5 whitespace-nowrap text-secondary tabular-nums">
      {formatHoursAndMinutes(duration)}
      {!isEverythingSelected && (
        <>
          <span aria-hidden="true" className="text-disabled">
            ·
          </span>
          <button
            aria-keyshortcuts={ariaKeyShortcuts(SELECT_ALL_CHORD)}
            className="flex cursor-pointer items-center gap-2 font-medium text-primary"
            onClick={onSelectAll}
            type="button"
          >
            Select all
            <span className="text-meta font-normal text-secondary">
              <ShortcutKeys chord={SELECT_ALL_CHORD} />
            </span>
          </button>
        </>
      )}
    </p>
  );

  if (layout === "large") {
    return (
      <header className="flex shrink-0 items-start gap-5 px-6 pt-1 pb-6 @max-3xl/page:gap-4 @max-3xl/page:pt-3">
        <SelectionCoverStack artworkUrls={artworkUrls} layout="large" />
        <div className="@container/selection-header flex h-26 min-w-0 flex-1 flex-col gap-1 @max-3xl/page:gap-0.5">
          <h1 className="-mt-1 truncate text-title leading-7 font-bold text-primary">{title}</h1>
          {details}
          <div className="mt-auto">
            <SelectionActions {...props} />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header
      className={cn(
        "@container/selection-header flex h-13 shrink-0 items-center gap-3 pr-(--page-end) pl-(--page-start)",
        !isLibraryVisible &&
          "@max-3xl/page:h-auto @max-3xl/page:flex-wrap @max-3xl/page:justify-end @max-3xl/page:gap-y-0 @max-3xl/page:pt-3 @max-3xl/page:pl-6",
      )}
      data-slot="page-header"
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3",
          !isLibraryVisible &&
            "@max-3xl/page:order-last @max-3xl/page:basis-full @max-3xl/page:pt-4 @max-3xl/page:pb-3",
        )}
      >
        <SelectionCoverStack artworkUrls={artworkUrls} layout="compact" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-dialog font-bold text-primary">{title}</h1>
          {details}
        </div>
      </div>
      <SelectionActions {...props} />
    </header>
  );
}

function SelectionCoverStack({
  artworkUrls,
  layout,
}: {
  artworkUrls: readonly (string | null)[];
  layout: SelectionHeaderLayout;
}) {
  const covers = (["front", "middle", "back"] as const)
    .slice(0, artworkUrls.length)
    .map((slot, index) => ({ artworkUrl: artworkUrls[index], slot }))
    .reverse();

  return (
    <div
      aria-hidden="true"
      className={cn("relative shrink-0", layout === "compact" ? "h-10 w-11" : "size-26")}
    >
      {covers.map(({ artworkUrl, slot }) => (
        <TrackArtwork
          artworkUrl={artworkUrl}
          className={cn(
            "absolute origin-top-left",
            layout === "compact" ? "size-6" : "size-20 rounded-lg",
            slot === "back" && "-rotate-22",
            slot === "middle" && "-rotate-6",
            slot === "front" && "rotate-6 shadow-cover",
            layout === "compact" && slot === "back" && "top-[13px] left-px",
            layout === "compact" && slot === "middle" && "top-[11px] left-[7px]",
            layout === "compact" && slot === "front" && "top-2.5 left-3.5",
            layout === "large" && slot === "back" && "top-[18px] left-0",
            layout === "large" && slot === "middle" && "top-[13px] left-2.5",
            layout === "large" && slot === "front" && "top-2.5 left-[22px]",
          )}
          key={slot}
        />
      ))}
    </div>
  );
}

function SelectionActions({
  allLiked,
  canQueue,
  layout,
  onAction,
  onClear,
  onOpenPlaylists,
  playlistTitle,
  target,
}: SelectionHeaderProps) {
  const count = target.entries.length;

  return (
    <div aria-label="Selection actions" className="flex shrink-0 items-center gap-2" role="group">
      <ActionButton
        action="playNext"
        disabled={!canQueue}
        icon={ArrowElbowDownRightIcon}
        label="Play next"
        layout={layout}
        onClick={() => onAction("playNext")}
      />
      <ActionButton
        action="addToQueue"
        disabled={!canQueue}
        icon={ListPlusIcon}
        label="Add to queue"
        layout={layout}
        onClick={() => onAction("addToQueue")}
      />
      <ActionButton
        action="addToPlaylist"
        icon={PlaylistIcon}
        label="Add to playlist"
        layout={layout}
        onClick={onOpenPlaylists}
      />
      <ActionButton
        action="like"
        icon={allLiked ? HeartBreakIcon : HeartIcon}
        label={allLiked ? "Unlike" : "Like"}
        layout={layout}
        onClick={() => onAction("like")}
      />
      <DropdownMenu>
        <Tooltip disableHoverablePopup>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    aria-label="More actions for the selection"
                    className="ring-0 aria-expanded:bg-control-pressed"
                    size="icon-compact"
                  />
                }
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent className="rounded-lg" sideOffset={8}>
            More actions for the selection
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent className="w-65 max-w-none" finalFocus sideOffset={6}>
          <MenuItem
            action="playNext"
            disabled={!canQueue}
            label="Play next"
            onClick={() => onAction("playNext")}
          />
          <MenuItem
            action="addToQueue"
            disabled={!canQueue}
            label="Add to queue"
            onClick={() => onAction("addToQueue")}
          />
          <MenuItem action="addToPlaylist" label="Add to playlist…" onClick={onOpenPlaylists} />
          <MenuItem
            action="like"
            label={allLiked ? "Unlike" : "Like"}
            onClick={() => onAction("like")}
          />
          <DropdownMenuSeparator />
          <MenuItem
            action="createPlaylist"
            label={`New playlist from ${formatTrackCount(count)}…`}
            onClick={() => onAction("createPlaylist")}
          />
          {playlistTitle !== null && (
            <>
              <DropdownMenuSeparator />
              <MenuItem
                action="removeFromPlaylist"
                label={`Remove from ${playlistTitle}`}
                onClick={() => onAction("removeFromPlaylist")}
              />
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <div aria-hidden="true" className="h-[18px] w-px shrink-0 bg-track" />
      <Button
        aria-keyshortcuts="Escape"
        aria-label="Done"
        className="gap-2 pr-2 pl-1.5 font-semibold text-primary"
        onClick={onClear}
        size="compact"
        variant="ghost"
      >
        Done
        <span aria-hidden="true" className="text-meta font-normal text-secondary">
          esc
        </span>
      </Button>
    </div>
  );
}

function ActionButton({
  action,
  disabled,
  icon: ActionIcon,
  label,
  layout,
  onClick,
}: {
  action: SelectionAction;
  disabled?: boolean;
  icon: Icon;
  label: string;
  layout: SelectionHeaderLayout;
  onClick: () => void;
}) {
  const labelRef = useRef<HTMLSpanElement>(null);

  return (
    <Tooltip
      disableHoverablePopup
      onOpenChange={(open, details) => {
        const opensFromPointerFocus =
          details.reason === "trigger-focus" &&
          document.documentElement.hasAttribute("data-pointer-focus");

        if (open && (labelRef.current?.checkVisibility() || opensFromPointerFocus)) {
          details.cancel();
        }
      }}
    >
      <TooltipTrigger
        aria-keyshortcuts={ariaKeyShortcuts(SELECTION_CHORDS[action])}
        aria-label={label}
        data-selection-action={action}
        render={
          <Button
            className={cn(
              "pr-3 pl-2.5 ring-0 has-data-[icon=inline-start]:pl-2.5",
              layout === "compact"
                ? "@max-3xl/selection-header:w-7 @max-3xl/selection-header:px-0"
                : "@max-xl/selection-header:w-7 @max-xl/selection-header:px-0",
            )}
            disabled={disabled}
            onClick={onClick}
            size="compact"
          />
        }
      >
        <ActionIcon aria-hidden="true" data-icon="inline-start" />
        <span
          className={
            layout === "compact"
              ? "@max-3xl/selection-header:hidden"
              : "@max-xl/selection-header:hidden"
          }
          ref={labelRef}
        >
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent className="rounded-lg pr-1" sideOffset={8}>
        {label}
        <Kbd>
          <ShortcutKeys chord={SELECTION_CHORDS[action]} />
        </Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function MenuItem({
  action,
  disabled,
  label,
  onClick,
}: {
  action: SelectionAction;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <DropdownMenuItem
      aria-keyshortcuts={ariaKeyShortcuts(SELECTION_CHORDS[action])}
      className="whitespace-nowrap"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
      <SelectionMenuShortcut action={action} />
    </DropdownMenuItem>
  );
}
