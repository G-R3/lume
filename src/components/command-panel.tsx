import type { KeyboardEvent, ReactNode } from "react";
import { PlaylistCoverArtwork } from "@/components/playlist-cover-artwork";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { playlistCover } from "@/lib/playlist-cover";
import { usePlaylist } from "@/lib/playlist-query";
import { getTracksById } from "@/lib/tracks-by-id";
import { cn } from "@/lib/utils";

export function CommandPanel({
  children,
  label,
  onClose,
  open,
}: {
  children: ReactNode;
  label: string;
  onClose: () => void;
  open: boolean;
}) {
  return (
    <Dialog
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      open={open}
    >
      <DialogContent
        aria-label={label}
        className="top-33 max-h-[calc(100vh-164px)] w-140 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function CommandPanelSearchRow({
  activeOptionId,
  children,
  isExpanded,
  label,
  listId,
  onKeyDown,
  onQueryChange,
  placeholder,
  query,
}: {
  activeOptionId: string | undefined;
  children?: ReactNode;
  isExpanded: boolean;
  label: string;
  listId: string;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onQueryChange: (query: string) => void;
  placeholder: string;
  query: string;
}) {
  return (
    <div className="flex h-13 shrink-0 items-center gap-3 px-[18px]">
      {children}
      <input
        aria-activedescendant={activeOptionId}
        aria-autocomplete="list"
        aria-controls={isExpanded ? listId : undefined}
        aria-expanded={isExpanded}
        aria-label={label}
        className="h-5 min-w-0 flex-1 bg-transparent text-[15px]/5 text-primary outline-none placeholder:text-secondary"
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        role="combobox"
        spellCheck={false}
        value={query}
      />
    </div>
  );
}

export function CommandPanelRow({
  "aria-keyshortcuts": ariaKeyShortcuts,
  children,
  className,
  highlighted,
  id,
  leading,
  onChoose,
  onHighlight,
}: {
  "aria-keyshortcuts"?: string;
  children: ReactNode;
  className?: string;
  highlighted: boolean;
  id: string;
  leading: ReactNode;
  onChoose: () => void;
  onHighlight: () => void;
}) {
  return (
    <div
      aria-keyshortcuts={ariaKeyShortcuts}
      aria-selected={highlighted}
      className={cn(
        "flex h-10 shrink-0 cursor-default items-center gap-3 rounded-sm px-2.5 text-body text-primary select-none aria-selected:bg-overlay-selected",
        className,
      )}
      id={id}
      onClick={onChoose}
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={onHighlight}
      role="option"
    >
      <span className="grid size-6 shrink-0 place-items-center">{leading}</span>
      {children}
    </div>
  );
}

export function PlaylistRowCover({ playlistId }: { playlistId: number }) {
  const { tracks } = useMusicLibrary();
  const playlist = usePlaylist(playlistId).data;
  const tracksById = getTracksById(tracks);

  const cover = playlistCover(
    playlist?.tracks.map((entry) => tracksById.get(entry.trackId)?.artworkUrl ?? null) ?? [],
  );

  return <PlaylistCoverArtwork cover={cover} size="row" />;
}
