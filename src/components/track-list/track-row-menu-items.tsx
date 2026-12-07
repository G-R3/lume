import { useRef, useState } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import {
  ArrowElbowDownRightIcon,
  FolderOpenIcon,
  HeartBreakIcon,
  HeartIcon,
  InfoIcon,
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
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { showInFolderLabel } from "@/lib/show-track-in-folder";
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
  const onlyEntry = count === 1 ? target.entries[0] : null;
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
          <DropdownMenuSubTrigger
            aria-keyshortcuts={keyShortcuts("addToPlaylist")}
            className="h-6 pr-[11px] whitespace-nowrap [&>svg]:text-inherit data-highlighted:[&>svg]:text-inherit"
            onClick={() => {
              openedByClick.current = true;
              requestAnimationFrame(() => onPlaylistPickerOpenChange(true));
            }}
            shortcut={shortcut("addToPlaylist")}
          >
            <PlaylistIcon aria-hidden="true" />
            Add to playlist
          </DropdownMenuSubTrigger>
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
      <DropdownMenuSeparator className="mx-2 my-[5px]" />
      <DropdownMenuItem
        aria-keyshortcuts={keyShortcuts("showDetails")}
        className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
        disabled={!onlyEntry}
        onClick={() => onlyEntry && run({ entry: onlyEntry, kind: "showDetails" })}
      >
        <InfoIcon aria-hidden="true" />
        Show details
        {shortcut("showDetails")}
      </DropdownMenuItem>
      <DropdownMenuItem
        aria-keyshortcuts={keyShortcuts("showInFolder")}
        className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
        disabled={!onlyEntry}
        onClick={() => onlyEntry && run({ entry: onlyEntry, kind: "showInFolder" })}
      >
        <FolderOpenIcon aria-hidden="true" />
        {showInFolderLabel()}
        {shortcut("showInFolder")}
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
