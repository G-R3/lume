import { MusicNotesIcon } from "@phosphor-icons/react";
import { TrackArtwork } from "@/components/track-artwork";
import type { PlaylistCover } from "@/lib/playlist-cover";
import { cn } from "@/lib/utils";

export function PlaylistCoverArtwork({
  cover,
  size,
}: {
  cover: PlaylistCover;
  size: "header" | "dialog" | "row";
}) {
  if (cover.kind === "placeholder") {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center bg-control inset-ring inset-ring-separator",
          size === "header" && "size-26 rounded-lg",
          size === "dialog" && "size-18 rounded-lg",
          size === "row" && "size-6 rounded-sm",
        )}
        data-slot="playlist-cover"
      >
        <MusicNotesIcon
          className={cn(
            "text-disabled",
            size === "header" && "size-7",
            size === "dialog" && "size-5.5",
            size === "row" && "size-3",
          )}
        />
      </div>
    );
  }

  if (cover.kind === "image") {
    return (
      <img
        alt=""
        aria-hidden="true"
        className={cn(
          "shrink-0 object-cover outline -outline-offset-1 outline-separator",
          size === "header" && "size-26 rounded-lg",
          size === "dialog" && "size-18 rounded-lg",
          size === "row" && "size-6 rounded-sm",
        )}
        data-slot="playlist-cover"
        src={cover.imageUrl}
      />
    );
  }

  const count = cover.artworkUrls.length;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid shrink-0 grid-cols-2 grid-rows-2 overflow-clip outline -outline-offset-1 outline-separator",
        size === "header" && "size-26 rounded-lg",
        size === "dialog" && "size-18 rounded-lg",
        size === "row" && "size-6 rounded-sm",
      )}
      data-slot="playlist-cover"
    >
      {cover.artworkUrls.map((artworkUrl, index) => (
        <TrackArtwork
          artworkUrl={artworkUrl}
          className={cn(
            "size-full rounded-none outline-0",
            count < 4 && index === 0 && "row-span-2",
            count === 1 && "col-span-2",
            count === 2 && "row-span-2",
          )}
          key={artworkUrl}
        />
      ))}
    </div>
  );
}
