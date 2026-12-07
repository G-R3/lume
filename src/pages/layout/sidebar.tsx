import { ContextMenu } from "@base-ui/react/context-menu";
import {
  DotsThreeIcon,
  GearIcon,
  HeartIcon,
  MusicNotesIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Link, useMatchRoute, useParams } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { type Ref, type RefObject, useRef, useState } from "react";
import type { MusicLibrary, PlaylistSummary } from "@shared/library";
import { DeletePlaylistDialog } from "@/components/delete-playlist-dialog";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { usePlaylistCreation } from "@/hooks/use-playlist-creation";
import { useOpenSettings } from "@/hooks/use-settings";
import { usePlaylistDropTarget } from "@/hooks/use-track-drag";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS } from "@/lib/keyboard-shortcuts";
import { DURATION, EASE } from "@/lib/motion";
import { useScanningSources } from "@/lib/library-query";
import { presentLibrarySources } from "@/lib/source-presentation";
import { libraryRows, likedRows } from "@/lib/track-sort";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AppSidebar() {
  const library = useMusicLibrary();
  const matchRoute = useMatchRoute();
  const isTracks = Boolean(matchRoute({ to: "/" }));
  const isLiked = Boolean(matchRoute({ to: "/liked" }));
  const likedCount = likedRows(library.tracks).length;
  const createTriggerRef = useRef<HTMLButtonElement>(null);
  const openPlaylistCreation = usePlaylistCreation();
  const openSettings = useOpenSettings();

  return (
    <Sidebar className="bg-page group-data-[side=left]:border-r-0 md:absolute! md:h-auto!">
      <SidebarHeader className="h-12 shrink-0 p-0 [-webkit-app-region:drag]" />

      <SidebarContent className="gap-3 pt-3 pb-2 scroll-area-scrollbar [scrollbar-width:auto]! [&::-webkit-scrollbar]:block!">
        <SidebarGroup className="px-3 py-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="h-7.5 text-primary group-hover/menu-item:bg-raised [&_svg]:text-secondary data-active:[&_svg]:text-primary"
                  isActive={isTracks}
                  render={<Link to="/" />}
                >
                  <MusicNotesIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">Tracks</span>

                  <NavCount count={libraryRows(library.tracks).length} />
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="h-7.5 text-primary group-hover/menu-item:bg-raised [&_svg]:text-secondary data-active:[&_svg]:text-primary"
                  isActive={isLiked}
                  render={<Link to="/liked" />}
                >
                  <HeartIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">Liked</span>
                  {likedCount > 0 && <NavCount count={likedCount} />}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="gap-3 px-3 py-0">
          <div className="flex h-7.5 items-center justify-between pr-0.75">
            <SidebarGroupLabel className="h-auto" render={<h2 />}>
              Playlists
            </SidebarGroupLabel>
            <Button
              aria-keyshortcuts={ariaKeyShortcuts(GLOBAL_SHORTCUTS.newPlaylist.chord)}
              aria-label="Create playlist"
              onClick={() => openPlaylistCreation({ finalFocus: createTriggerRef, target: null })}
              ref={createTriggerRef}
              size="icon-sm"
              variant="ghost"
            >
              <PlusIcon aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
          <SidebarGroupContent>
            <SidebarMenu className="relative gap-0.5">
              <AnimatePresence initial={false} mode="popLayout">
                {library.playlists.map((playlist, index) => (
                  <PlaylistSidebarItem
                    createTriggerRef={createTriggerRef}
                    key={playlist.id}
                    neighborId={(library.playlists[index + 1] ?? library.playlists[index - 1])?.id}
                    playlist={playlist}
                  />
                ))}
              </AnimatePresence>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="shrink-0 gap-1 px-3 pt-2 pb-4">
        <SourceFooter library={library} />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-keyshortcuts={ariaKeyShortcuts(GLOBAL_SHORTCUTS.openSettings.chord)}
              className="h-7.5 text-primary group-hover/menu-item:bg-raised [&_span_svg]:size-3 [&_svg]:text-secondary"
              onClick={() => openSettings("folders")}
            >
              <GearIcon aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">Settings</span>
              <span className="shrink-0 text-meta text-secondary">
                <ShortcutKeys chord={GLOBAL_SHORTCUTS.openSettings.chord} />
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function NavCount({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("shrink-0 text-meta font-normal text-secondary tabular-nums", className)}>
      {count.toLocaleString()}
    </span>
  );
}

const MotionSidebarMenuItem = motion.create(SidebarMenuItem);

function PlaylistSidebarItem({
  createTriggerRef,
  neighborId,
  playlist,
  ref,
}: {
  createTriggerRef: RefObject<HTMLButtonElement | null>;
  neighborId: number | undefined;
  playlist: PlaylistSummary;
  ref?: Ref<HTMLLIElement>;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const params = useParams({ strict: false });

  const isActive = params.playlistId === playlist.id;

  const { dropTargetProps, isDropTarget } = usePlaylistDropTarget({
    playlistId: playlist.id,
    title: playlist.title,
  });

  const menuItems = (
    <DropdownMenuItem
      className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
      onClick={() => setDeleteOpen(true)}
    >
      <TrashIcon aria-hidden="true" />
      Delete playlist
    </DropdownMenuItem>
  );

  return (
    <MotionSidebarMenuItem
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: DURATION.fast, ease: EASE.out }, y: -4 }}
      initial={{ opacity: 0, y: -4 }}
      layout="position"
      ref={ref}
      {...dropTargetProps}
      transition={{
        duration: DURATION.enter,
        ease: EASE.out,
        layout: { duration: DURATION.move, ease: EASE.inOut },
      }}
    >
      <ContextMenu.Root>
        <ContextMenu.Trigger
          render={
            <SidebarMenuButton
              className="h-7.5 text-primary group-hover/menu-item:bg-raised data-drop-target:bg-accent-tint! data-drop-target:inset-ring data-drop-target:inset-ring-accent"
              data-drop-target={isDropTarget ? "" : undefined}
              data-playlist-id={playlist.id}
              isActive={isActive}
              render={<Link params={{ playlistId: playlist.id }} to="/playlists/$playlistId" />}
            />
          }
        >
          <span className="min-w-0 flex-1 truncate">{playlist.title}</span>
          <NavCount
            className="min-w-6 text-right group-hover/menu-item:invisible group-has-focus-visible/menu-item:invisible group-has-data-popup-open/menu-item:invisible"
            count={playlist.trackCount}
          />
        </ContextMenu.Trigger>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`More options for ${playlist.title}`}
                className="absolute top-0.75 right-1 opacity-0 group-hover/menu-item:opacity-100 group-has-focus-visible/menu-item:opacity-100 data-popup-open:opacity-100"
                onMouseDown={(event) => event.preventDefault()}
                ref={menuTriggerRef}
                size="icon-sm"
                static
                variant="row-action"
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="inset-ring-0">{menuItems}</DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenuContent className="inset-ring-0" side="right" sideOffset={0}>
          {menuItems}
        </DropdownMenuContent>
      </ContextMenu.Root>
      <DeletePlaylistDialog
        focusAfterCancel={menuTriggerRef}
        focusAfterDelete={() =>
          neighborId !== undefined
            ? document.querySelector<HTMLElement>(`[data-playlist-id="${neighborId}"]`)
            : createTriggerRef.current
        }
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        playlist={playlist}
      />
    </MotionSidebarMenuItem>
  );
}

function SourceFooter({ library }: { library: MusicLibrary }) {
  const footer = presentLibrarySources(library, useScanningSources(), useMinuteClock()).footer;

  return (
    <p className="truncate px-2 text-meta text-secondary" title={footer.tooltip}>
      {footer.text}
    </p>
  );
}
