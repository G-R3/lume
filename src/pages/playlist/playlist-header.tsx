import {
  DotsThreeIcon,
  PencilSimpleIcon,
  PlayIcon,
  ShuffleAngularIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useRef, useState } from "react";
import type { PlaylistDetails } from "@shared/library";
import { DeletePlaylistDialog } from "@/components/delete-playlist-dialog";
import { PlaylistCoverArtwork } from "@/components/playlist-cover-artwork";
import { PlaylistDetailsDialog } from "@/components/playlist-details-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSidebar } from "@/components/ui/sidebar";
import { usePlayback } from "@/hooks/use-playback";
import { formatTotalDuration } from "@/lib/format-duration";
import { formatTrackCount } from "@/lib/format-track-count";
import { playlistCover } from "@/lib/playlist-cover";
import { sessionSource } from "@/lib/queue/source";
import type { TrackRow, TrackSort } from "@/lib/track-sort";
import { cn } from "@/lib/utils";

export function PlaylistTopBar({ children }: { children: ReactNode }) {
  const isLibraryVisible = useSidebar().open;

  return (
    <div
      className={cn(
        "flex h-13 shrink-0 items-center justify-end gap-2 pr-(--page-end) pl-(--page-start)",
        !isLibraryVisible && "@max-3xl/page:gap-1",
      )}
      data-slot="page-header"
    >
      {children}
    </div>
  );
}

export function PlaylistHeader({
  filter,
  items,
  playlist,
  sort,
  trackArtworkUrls,
}: {
  filter: string | null;
  items: readonly TrackRow[];
  playlist: PlaylistDetails;
  sort: TrackSort;
  trackArtworkUrls: readonly (string | null)[];
}) {
  const playback = usePlayback();

  const source = { kind: "playlist", playlistId: playlist.id, title: playlist.title } as const;
  const trackCount = filter === null ? playlist.tracks.length : items.length;
  const showsCount = filter !== null || trackCount > 0;
  const canPlay = playback.isInitialized && items.some((item) => item.track.available);

  return (
    <header className="flex shrink-0 items-start gap-5 px-6 pt-1 pb-6">
      <PlaylistCoverArtwork
        cover={playlistCover(playlist.imageUrl, trackArtworkUrls)}
        size="header"
      />
      <div className="flex h-26 min-w-0 flex-1 flex-col gap-1">
        <h1 className="-mt-1 truncate text-title/7 font-bold text-primary">{playlist.title}</h1>
        {playlist.description && (
          <p className="truncate text-body/4.5 text-primary" title={playlist.description}>
            {playlist.description}
          </p>
        )}
        {showsCount && (
          <p className="text-body/4.5 text-secondary tabular-nums">
            {formatTrackCount(trackCount)}
            {" · "}
            {formatTotalDuration(items.map((item) => item.track))}
          </p>
        )}
        <div aria-label="Playback actions" className="mt-auto flex items-center gap-2" role="group">
          <Button
            className="h-7 font-semibold"
            disabled={!canPlay}
            onClick={() => playback.playSource(sessionSource(source, items, filter, sort))}
            type="button"
            variant="primary"
          >
            <PlayIcon
              aria-hidden="true"
              className="size-3"
              data-icon="inline-start"
              weight="fill"
            />
            Play
          </Button>
          <Button
            aria-label="Shuffle play"
            className="h-7"
            disabled={!canPlay}
            onClick={() => playback.shufflePlay(sessionSource(source, items, filter, sort))}
            type="button"
          >
            <ShuffleAngularIcon aria-hidden="true" className="size-3.5" data-icon="inline-start" />
            Shuffle
          </Button>
          <PlaylistMenu playlist={playlist} trackArtworkUrls={trackArtworkUrls} />
        </div>
      </div>
    </header>
  );
}

function PlaylistMenu({
  playlist,
  trackArtworkUrls,
}: {
  playlist: PlaylistDetails;
  trackArtworkUrls: readonly (string | null)[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`More options for ${playlist.title}`}
              className="size-7"
              ref={menuTriggerRef}
              size="icon"
            />
          }
        >
          <DotsThreeIcon aria-hidden="true" className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="inset-ring-0">
          <DropdownMenuItem
            className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={() => setEditOpen(true)}
          >
            <PencilSimpleIcon aria-hidden="true" />
            Edit details…
          </DropdownMenuItem>
          <DropdownMenuItem
            className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={() => setDeleteOpen(true)}
          >
            <TrashIcon aria-hidden="true" />
            Delete playlist
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <PlaylistDetailsDialog
        mode={{ kind: "edit", playlist, trackArtworkUrls }}
        onOpenChange={setEditOpen}
        open={editOpen}
      />
      <DeletePlaylistDialog
        focusAfterCancel={menuTriggerRef}
        focusAfterDelete={() =>
          document.querySelector<HTMLElement>('[data-sidebar="menu-button"][data-active]')
        }
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        playlist={{ ...playlist, trackCount: playlist.tracks.length }}
      />
    </>
  );
}
