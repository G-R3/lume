import { type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Toolbar } from "@base-ui/react/toolbar";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import {
  ArrowElbowDownRightIcon,
  DotsThreeIcon,
  HeartBreakIcon,
  HeartIcon,
  ListPlusIcon,
  MinusCircleIcon,
  PlaylistIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDuration } from "@/lib/format-duration";
import { DURATION, EASE, SPRING } from "@/lib/motion";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { ShortcutKeys } from "@/components/shortcut-keys";
import type { Destination } from "@/components/track-list/actions/add-to-playlist-flow";
import { PlaylistPicker } from "@/components/track-list/actions/playlist-picker";
import { SelectionMenuShortcut } from "@/components/track-list/selection/selection-menu-shortcut";
import {
  type SelectionAction,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";

type SelectionBarProps = {
  allLiked: boolean;
  canQueue: boolean;
  canRemove: boolean;
  count: number;
  duration: number;
  onAction: (action: Exclude<SelectionAction, "addToPlaylist" | "commandMenu">) => void;
  onClear: () => void;
  onPickPlaylist: (destination: Destination) => void;
  onPlaylistMenuOpenChange: (open: boolean) => void;
  playlistMenuOpen: boolean;
};

type BarMotion = "instant" | "spring" | "reduced";

const BAR_FADE_VARIANTS: Variants = {
  hidden: (mode: BarMotion) => ({
    opacity: 0,
    transition:
      mode === "instant"
        ? { duration: 0 }
        : mode === "reduced"
          ? { duration: DURATION.exit, ease: EASE.out }
          : SPRING.exit,
  }),
  shown: (mode: BarMotion) => ({
    opacity: 1,
    transition:
      mode === "instant"
        ? { duration: 0 }
        : mode === "reduced"
          ? { duration: 0.14, ease: EASE.out }
          : SPRING.ui,
  }),
};

const BAR_RISE_VARIANTS: Variants = {
  hidden: (mode: BarMotion) =>
    mode === "spring"
      ? { scale: 0.975, transition: SPRING.exit, y: 8 }
      : { scale: 1, transition: { duration: 0 }, y: 0 },
  shown: (mode: BarMotion) => ({
    scale: 1,
    transition: mode === "spring" ? SPRING.ui : { duration: 0 },
    y: 0,
  }),
};

export function FloatingSelectionBar({
  lastInput,
  shown,
  ...barProps
}: SelectionBarProps & { lastInput: "keyboard" | "pointer"; shown: boolean }) {
  const prefersReducedMotion = useReducedMotion();

  const barMotion: BarMotion =
    lastInput === "keyboard" ? "instant" : prefersReducedMotion ? "reduced" : "spring";

  const [toastLiftWhileShown, setToastLiftWhileShown] = useState<number | null>(null);
  const toastLift = shown ? toastLiftWhileShown : null;

  const toastsLifted = toastLift !== null;

  useLayoutEffect(() => {
    if (toastLift === null) return;

    const root = document.documentElement;

    root.style.setProperty("--toast-lift", `${toastLift}px`);

    return () => {
      root.style.removeProperty("--toast-lift");
    };
  }, [toastLift]);

  useLayoutEffect(() => {
    if (!toastsLifted) return;

    const root = document.documentElement;

    root.dataset.toastsLifted = "";

    return () => {
      delete root.dataset.toastsLifted;
      // Forces a style update so the viewport drops before a toast can mount and animate it.
      document.querySelector("[data-slot='toast-viewport']")?.getBoundingClientRect();
    };
  }, [toastsLifted]);

  const observeBar = (bar: HTMLDivElement | null) => {
    if (!bar) return;

    const measure = () => setToastLiftWhileShown(toastLiftFor(bar));
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(bar);

    if (bar.offsetParent) observer.observe(bar.offsetParent);

    window.addEventListener("resize", measure);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  };

  return (
    <AnimatePresence custom={barMotion}>
      {shown && (
        <motion.div
          animate="shown"
          className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center"
          custom={barMotion}
          data-selection-bar
          exit="hidden"
          initial={barMotion === "instant" ? false : "hidden"}
          key="selection-bar"
          variants={BAR_FADE_VARIANTS}
        >
          <motion.div
            className="pointer-events-auto origin-bottom"
            custom={barMotion}
            ref={observeBar}
            variants={BAR_RISE_VARIANTS}
          >
            <SelectionBar {...barProps} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function toastLiftFor(bar: HTMLElement) {
  const lane = bar.offsetParent;
  const toasts = document.querySelector("[data-slot='toast-viewport']")?.getBoundingClientRect();

  if (!lane || !toasts) return null;

  const laneBox = lane.getBoundingClientRect();
  const untransformedLeft = laneBox.left + bar.offsetLeft;
  const untransformedTop = laneBox.top + bar.offsetTop;

  const collides =
    untransformedLeft < toasts.right && untransformedLeft + bar.offsetWidth > toasts.left;

  return collides ? window.innerHeight - untransformedTop : null;
}

function SelectionBar({
  allLiked,
  canQueue,
  canRemove,
  count,
  duration,
  onAction,
  onClear,
  onPickPlaylist,
  onPlaylistMenuOpenChange,
  playlistMenuOpen,
}: SelectionBarProps) {
  const countLabel = `${count.toLocaleString()} selected`;
  const [playlistQuery, setPlaylistQuery] = useState("");
  const [wasPlaylistMenuOpen, setWasPlaylistMenuOpen] = useState(playlistMenuOpen);
  const runAfterPlaylistMenuCloses = useRef<(() => void) | null>(null);

  if (playlistMenuOpen !== wasPlaylistMenuOpen) {
    setWasPlaylistMenuOpen(playlistMenuOpen);

    if (playlistMenuOpen) setPlaylistQuery("");
  }

  return (
    <TooltipProvider delay={500}>
      <Toolbar.Root
        aria-label={countLabel}
        className="flex items-center gap-0.5 rounded-xl bg-overlay p-1 shadow-menu surface-overlay"
      >
        <div className="flex h-7 items-center gap-2 pr-2 pl-2.5 tabular-nums">
          <span className="text-body font-medium text-primary">{countLabel}</span>
          <span className="text-meta text-secondary">{formatDuration(duration)}</span>
        </div>
        <Toolbar.Separator className="h-4 w-px shrink-0 bg-separator" />
        <MenuPrimitive.FilterProvider
          autoHighlight
          filter={null}
          onValueChange={(query, eventDetails) => {
            if (eventDetails.reason !== "popup-close") setPlaylistQuery(query);
          }}
          value={playlistQuery}
        >
          <DropdownMenu
            onOpenChange={onPlaylistMenuOpenChange}
            onOpenChangeComplete={(isOpen) => {
              if (isOpen) return;
              runAfterPlaylistMenuCloses.current?.();
              runAfterPlaylistMenuCloses.current = null;
            }}
            open={playlistMenuOpen}
          >
            <BarAction
              action="addToPlaylist"
              label="Add to playlist"
              render={
                <DropdownMenuTrigger
                  render={
                    <Button
                      className="rounded-lg pr-2.5 pl-2 text-body text-primary hover:not-data-disabled:text-primary has-data-[icon=inline-start]:pl-2 focus-visible:-outline-offset-2 data-popup-open:bg-control [&_svg]:text-secondary"
                      size="compact"
                      variant="ghost"
                    />
                  }
                />
              }
              tooltipDisabled={playlistMenuOpen}
            >
              <PlaylistIcon aria-hidden="true" data-icon="inline-start" />
              Add to playlist
            </BarAction>
            <DropdownMenuContent
              className="flex w-55 max-w-none flex-col inset-ring-0"
              finalFocus
              side="top"
              sideOffset={8}
            >
              <PlaylistPicker
                onCreate={() => {
                  runAfterPlaylistMenuCloses.current = () => onAction("createPlaylist");
                  onPlaylistMenuOpenChange(false);
                }}
                onPick={(destination) => {
                  runAfterPlaylistMenuCloses.current = () => onPickPlaylist(destination);
                  onPlaylistMenuOpenChange(false);
                }}
                query={playlistQuery}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </MenuPrimitive.FilterProvider>
        {canQueue && (
          <BarAction
            action="addToQueue"
            label="Add to queue"
            render={
              <Button
                className="rounded-lg pr-2.5 pl-2 text-body text-primary hover:not-data-disabled:text-primary has-data-[icon=inline-start]:pl-2 focus-visible:-outline-offset-2 [&_svg]:text-secondary"
                size="compact"
                onClick={() => onAction("addToQueue")}
                variant="ghost"
              />
            }
          >
            <ListPlusIcon aria-hidden="true" data-icon="inline-start" />
            Add to queue
          </BarAction>
        )}
        <BarAction
          action="like"
          label={allLiked ? "Unlike" : "Like"}
          render={
            <Button
              className="rounded-lg pr-2.5 pl-2 text-body text-primary hover:not-data-disabled:text-primary has-data-[icon=inline-start]:pl-2 focus-visible:-outline-offset-2 [&_svg]:text-secondary"
              size="compact"
              onClick={() => onAction("like")}
              variant="ghost"
            />
          }
        >
          {allLiked ? (
            <HeartBreakIcon aria-hidden="true" data-icon="inline-start" />
          ) : (
            <HeartIcon aria-hidden="true" data-icon="inline-start" />
          )}
          {allLiked ? "Unlike" : "Like"}
        </BarAction>
        {canRemove && (
          <BarAction
            action="removeFromPlaylist"
            label="Remove from playlist"
            render={
              <Button
                className="rounded-lg pr-2.5 pl-2 text-body text-danger has-data-[icon=inline-start]:pl-2 hover:not-data-disabled:bg-danger/14 hover:not-data-disabled:text-danger focus-visible:text-danger focus-visible:-outline-offset-2 [&_svg]:fill-danger"
                size="compact"
                onClick={() => onAction("removeFromPlaylist")}
                variant="ghost"
              />
            }
          >
            <MinusCircleIcon aria-hidden="true" data-icon="inline-start" />
            Remove
          </BarAction>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Toolbar.Button
                aria-label="More actions for the selection"
                data-bar-action="createPlaylist"
                render={
                  <Button
                    className="rounded-lg focus-visible:-outline-offset-2"
                    size="icon-compact"
                    variant="ghost"
                  />
                }
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="max-w-none inset-ring-0"
            side="top"
            sideOffset={8}
          >
            {canQueue && (
              <DropdownMenuItem
                aria-keyshortcuts={ariaKeyShortcuts(SELECTION_CHORDS.playNext)}
                className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
                onClick={() => onAction("playNext")}
              >
                <ArrowElbowDownRightIcon aria-hidden="true" />
                Play next
                <SelectionMenuShortcut action="playNext" />
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              aria-keyshortcuts={ariaKeyShortcuts(SELECTION_CHORDS.createPlaylist)}
              className="h-6 pr-3 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
              onClick={() => onAction("createPlaylist")}
            >
              <PlusIcon aria-hidden="true" />
              New playlist
              <SelectionMenuShortcut action="createPlaylist" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Toolbar.Separator className="h-4 w-px shrink-0 bg-separator" />
        <Toolbar.Button
          aria-keyshortcuts="Escape"
          aria-label="Clear selection"
          onClick={onClear}
          render={
            <Button
              className="rounded-lg px-2.5 font-normal focus-visible:-outline-offset-2"
              size="compact"
              variant="ghost"
            />
          }
        >
          esc
        </Toolbar.Button>
      </Toolbar.Root>
    </TooltipProvider>
  );
}

function BarAction({
  action,
  children,
  label,
  render,
  tooltipDisabled = false,
}: {
  action: SelectionAction;
  children: ReactNode;
  label: string;
  render: ReactElement;
  tooltipDisabled?: boolean;
}) {
  return (
    <Tooltip
      disabled={tooltipDisabled}
      disableHoverablePopup
      onOpenChange={(open, details) => {
        if (
          open &&
          details.reason === "trigger-focus" &&
          document.documentElement.hasAttribute("data-pointer-focus")
        ) {
          details.cancel();
        }
      }}
    >
      <TooltipTrigger
        aria-keyshortcuts={ariaKeyShortcuts(SELECTION_CHORDS[action])}
        data-bar-action={action}
        render={<Toolbar.Button render={render} />}
      >
        {children}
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
