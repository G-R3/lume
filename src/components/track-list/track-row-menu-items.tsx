import { useRef, useState } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import {
  ArrowElbowDownRightIcon,
  CaretRightIcon,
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
  DropdownMenuSub,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { SelectionMenuShortcut } from "@/components/track-list/selection/selection-menu-shortcut";
import {
  type SelectionAction,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import { PlaylistPicker } from "@/components/track-list/actions/playlist-picker";
import type { TrackAction } from "@/components/track-list/actions/track-actions";
import type { RowMenu } from "@/components/track-list/selection/track-selection";

export function TrackRowMenuItems({
  canQueue,
  menu,
  onClose,
  onPlaylistPickerOpenChange,
  playlistPickerOpen,
  playlistTitle,
  run,
}: {
  canQueue: boolean;
  menu: RowMenu;
  onClose: () => void;
  onPlaylistPickerOpenChange: (open: boolean) => void;
  playlistPickerOpen: boolean;
  playlistTitle: string | null;
  run: (action: TrackAction) => void;
}) {
  const { namesTarget, target, targetsSelection } = menu;
  const count = target.entries.length;
  const countLabel = count.toLocaleString();
  const likes = target.entries.some((entry) => !entry.liked);
  const openedByClick = useRef(false);
  const [playlistQuery, setPlaylistQuery] = useState("");
  const [wasPlaylistPickerOpen, setWasPlaylistPickerOpen] = useState(playlistPickerOpen);

  if (playlistPickerOpen !== wasPlaylistPickerOpen) {
    setWasPlaylistPickerOpen(playlistPickerOpen);

    if (playlistPickerOpen) setPlaylistQuery("");
  }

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
      <MenuPrimitive.FilterProvider
        autoHighlight
        filter={null}
        onValueChange={(query, eventDetails) => {
          if (eventDetails.reason !== "popup-close") setPlaylistQuery(query);
        }}
        value={playlistQuery}
      >
        <DropdownMenuSub
          onOpenChange={(open, eventDetails) => {
            if (open) {
              onPlaylistPickerOpenChange(true);
            } else if (openedByClick.current && eventDetails.reason === "trigger-hover") {
              eventDetails.cancel();
            } else {
              openedByClick.current = false;
              onPlaylistPickerOpenChange(false);
            }
          }}
          open={playlistPickerOpen}
        >
          <MenuPrimitive.SubmenuTrigger
            aria-keyshortcuts={keyShortcuts("addToPlaylist")}
            className="flex h-6 cursor-default items-center gap-2 rounded-sm pr-[11px] pl-2 text-body whitespace-nowrap text-primary outline-none select-none data-highlighted:bg-hover data-popup-open:bg-hover"
            onClick={() => {
              openedByClick.current = true;
              requestAnimationFrame(() => onPlaylistPickerOpenChange(true));
            }}
          >
            <PlaylistIcon aria-hidden="true" className="size-4 shrink-0" />
            Add to playlist
            <span className="ml-auto flex items-center gap-2.5">
              {shortcut("addToPlaylist")}
              <CaretRightIcon
                aria-hidden="true"
                className="size-2.5 text-secondary"
                weight="bold"
              />
            </span>
          </MenuPrimitive.SubmenuTrigger>
          <DropdownMenuSubContent
            className="flex w-55 max-w-none flex-col inset-ring-0"
            sideOffset={2}
          >
            <PlaylistPicker
              onCreate={() => {
                onClose();
                run({ kind: "createPlaylist", target });
              }}
              onPick={(destination) => {
                onClose();
                run({ destination, kind: "addToPlaylist", target });
              }}
              query={playlistQuery}
            />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </MenuPrimitive.FilterProvider>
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
