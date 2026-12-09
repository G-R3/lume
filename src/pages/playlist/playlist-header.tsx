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
import { formatTrackTotal, sumTrackSeconds } from "@/lib/format-track-total";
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
  rows,
  sort,
  trackArtworkUrls,
}: {
  filter: string | null;
  items: readonly TrackRow[];
  playlist: PlaylistDetails;
  rows: readonly TrackRow[];
  sort: TrackSort;
  trackArtworkUrls: readonly (string | null)[];
}) {
  const playback = usePlayback();

  const source = { kind: "playlist", playlistId: playlist.id, title: playlist.title } as const;
  const isFiltering = filter !== null && items.length > 0;
  const playableRows = isFiltering ? items : rows;
  const playFilter = isFiltering ? filter : null;
  const canPlay = playback.isInitialized && playableRows.some((row) => row.track.available);

  const totalText = formatTrackTotal({
    filter: isFiltering ? { matchedCount: items.length } : undefined,
    seconds: sumTrackSeconds(rows.map((row) => row.track)),
    trackCount: rows.length,
  });

  return (
    <header className="flex shrink-0 items-start gap-5 px-6 pt-1 pb-6 @max-3xl/page:gap-4 @max-3xl/page:pt-3">
      <PlaylistCoverArtwork
        cover={playlistCover(playlist.imageUrl, trackArtworkUrls)}
        size="header"
      />
      <div className="flex h-26 min-w-0 flex-1 flex-col gap-1 @max-3xl/page:gap-0.5">
        <h1 className="-mt-1 truncate text-title leading-7 font-bold text-primary">
          {playlist.title}
        </h1>
        {playlist.description && (
          <p className="truncate text-body/4.5 text-primary" title={playlist.description}>
            {playlist.description}
          </p>
        )}
        <p className="text-body/4.5 text-secondary tabular-nums">{totalText}</p>
        <div aria-label="Playback actions" className="mt-auto flex items-center gap-2" role="group">
          <Button
            disabled={!canPlay}
            onClick={() =>
              playback.playSource(sessionSource(source, playableRows, playFilter, sort))
            }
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
            disabled={!canPlay}
            onClick={() =>
              playback.shufflePlay(sessionSource(source, playableRows, playFilter, sort))
            }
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
              ref={menuTriggerRef}
              size="icon"
            />
          }
        >
          <DotsThreeIcon aria-hidden="true" className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <PencilSimpleIcon aria-hidden="true" />
            Edit details…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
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
