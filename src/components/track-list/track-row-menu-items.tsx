import {
  ArrowElbowDownRightIcon,
  HeartBreakIcon,
  HeartIcon,
  ListPlusIcon,
  MinusCircleIcon,
  PlaylistIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { SelectionMenuShortcut } from "@/components/track-list/selection/selection-menu-shortcut";
import {
  type SelectionAction,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import type { TrackAction } from "@/components/track-list/actions/track-actions";
import type { RowMenu } from "@/components/track-list/selection/track-selection";

export function TrackRowMenuItems({
  canQueue,
  menu,
  playlistTitle,
  run,
}: {
  canQueue: boolean;
  menu: RowMenu;
  playlistTitle: string | null;
  run: (action: TrackAction) => void;
}) {
  const { namesTarget, target, targetsSelection } = menu;
  const count = target.entries.length;
  const countLabel = count.toLocaleString();
  const likes = target.entries.some((entry) => !entry.liked);

  const keyShortcuts = (action: SelectionAction) =>
    targetsSelection ? ariaKeyShortcuts(SELECTION_CHORDS[action]) : undefined;

  const shortcut = (action: SelectionAction) =>
    targetsSelection && <SelectionMenuShortcut action={action} />;

  const items = (
    <>
      {canQueue && (
        <>
          <DropdownMenuItem
            aria-keyshortcuts={keyShortcuts("playNext")}
            className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={() => run({ kind: "playNext", target })}
          >
            <ArrowElbowDownRightIcon aria-hidden="true" />
            Play next
            {shortcut("playNext")}
          </DropdownMenuItem>
          <DropdownMenuItem
            aria-keyshortcuts={keyShortcuts("addToQueue")}
            className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={() => run({ kind: "addToQueue", target })}
          >
            <ListPlusIcon aria-hidden="true" />
            Add to queue
            {shortcut("addToQueue")}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="mx-2 my-[5px]" />
        </>
      )}
      <DropdownMenuItem
        aria-keyshortcuts={keyShortcuts("addToPlaylist")}
        className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
        onClick={() => run({ kind: "addToPlaylist", target })}
      >
        <PlaylistIcon aria-hidden="true" />
        Add to playlist
        {shortcut("addToPlaylist")}
      </DropdownMenuItem>
      <DropdownMenuItem
        aria-keyshortcuts={keyShortcuts("createPlaylist")}
        className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
        onClick={() => run({ kind: "createPlaylist", target })}
      >
        <PlusIcon aria-hidden="true" />
        New playlist
        {shortcut("createPlaylist")}
      </DropdownMenuItem>
      <DropdownMenuSeparator className="mx-2 my-[5px]" />
      <DropdownMenuItem
        aria-keyshortcuts={keyShortcuts("like")}
        className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
        onClick={() => run({ kind: "like", target })}
      >
        {likes ? <HeartIcon aria-hidden="true" /> : <HeartBreakIcon aria-hidden="true" />}
        {likes ? "Like" : "Unlike"}
        {shortcut("like")}
      </DropdownMenuItem>
      {playlistTitle !== null && (
        <>
          <DropdownMenuSeparator className="mx-2 my-[5px]" />
          <DropdownMenuItem
            aria-keyshortcuts={keyShortcuts("removeFromPlaylist")}
            className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={() => run({ kind: "removeFromPlaylist", target })}
          >
            <MinusCircleIcon aria-hidden="true" />
            <span className="truncate" title={`Remove from ${playlistTitle}`}>
              {count === 1 ? "Remove" : `Remove ${countLabel}`} from {playlistTitle}
            </span>
            {shortcut("removeFromPlaylist")}
          </DropdownMenuItem>
        </>
      )}
    </>
  );

  if (!namesTarget) return items;

  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel className="block h-6 max-w-72 truncate leading-6">
        {target.entries[0].title}
      </DropdownMenuLabel>
      {items}
    </DropdownMenuGroup>
  );
}
