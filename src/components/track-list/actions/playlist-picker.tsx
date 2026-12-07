import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { filterPlaylists } from "@/lib/playlist-filter";
import type { Destination } from "@/components/track-list/actions/add-to-playlist-flow";

export function PlaylistPicker({
  onCreate,
  onPick,
  query,
}: {
  onCreate: () => void;
  onPick: (destination: Destination) => void;
  query: string;
}) {
  const { playlists } = useMusicLibrary();
  const matches = filterPlaylists(playlists, query);
  const isSearching = query.trim() !== "";

  return (
    <>
      <div className="flex h-6 shrink-0 items-center gap-[9px] rounded-sm bg-raised pr-2 pl-[9px] inset-ring inset-ring-focus">
        <MagnifyingGlassIcon aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
        <MenuPrimitive.Input
          aria-label="Find a playlist"
          autoFocus
          className="h-full min-w-0 flex-1 bg-transparent text-body text-primary outline-none placeholder:text-secondary"
          placeholder="Find a playlist"
        />
      </div>
      <MenuPrimitive.List
        aria-label="Playlists"
        className="mt-1 flex min-h-0 flex-col overflow-y-auto overscroll-contain outline-none empty:hidden"
      >
        {!isSearching && (
          <>
            <DropdownMenuItem
              className="h-6 shrink-0 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
              onClick={onCreate}
            >
              <PlusIcon aria-hidden="true" />
              New playlist…
            </DropdownMenuItem>
            {matches.length > 0 && <DropdownMenuSeparator className="mx-2 my-[5px]" />}
          </>
        )}
        {matches.map(({ playlist, title }) => (
          <DropdownMenuItem
            className="h-6 shrink-0"
            key={playlist.id}
            onClick={() => onPick({ playlistId: playlist.id, title: playlist.title })}
          >
            <span className="min-w-0 flex-1 truncate pl-6">
              {title[0]}
              <span className="font-bold">{title[1]}</span>
              {title[2]}
            </span>
            <span className="shrink-0 text-meta text-secondary tabular-nums">
              {playlist.trackCount.toLocaleString()}
            </span>
          </DropdownMenuItem>
        ))}
      </MenuPrimitive.List>
      <MenuPrimitive.Empty className="mt-1 flex h-6 shrink-0 items-center pl-8 text-body text-secondary">
        No playlists found
      </MenuPrimitive.Empty>
    </>
  );
}
