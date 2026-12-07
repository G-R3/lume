import { useNavigate, useParams } from "@tanstack/react-router";
import type { KeyboardEvent, RefObject } from "react";
import type { PlaylistSummary } from "@shared/library";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FieldError } from "@/components/ui/field";
import { ariaKeyShortcuts, DIALOG_CHORDS, matchesChord } from "@/lib/keyboard-shortcuts";
import { useDeletePlaylistMutation } from "@/lib/playlist-mutations";

type DeletePlaylistDialogProps = {
  focusAfterCancel: RefObject<HTMLElement | null>;
  focusAfterDelete: () => HTMLElement | null | undefined;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  playlist: PlaylistSummary;
};

export function DeletePlaylistDialog({
  focusAfterCancel,
  focusAfterDelete,
  onOpenChange,
  open,
  playlist,
}: DeletePlaylistDialogProps) {
  const deletePlaylist = useDeletePlaylistMutation();
  const navigate = useNavigate();
  const params = useParams({ strict: false });

  const isOpenPlaylist = params.playlistId === playlist.id;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && deletePlaylist.isPending) return;

    if (!nextOpen) deletePlaylist.reset();

    onOpenChange(nextOpen);
  };

  const handleDelete = async () => {
    try {
      await deletePlaylist.mutateAsync(playlist.id);
    } catch {
      return;
    }

    onOpenChange(false);

    if (isOpenPlaylist) await navigate({ replace: true, to: "/" });

    requestAnimationFrame(() => focusAfterDelete()?.focus());
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!matchesChord(DIALOG_CHORDS.confirmDelete, event)) return;

    event.preventDefault();

    if (!deletePlaylist.isPending) void handleDelete();
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        className="top-33 w-95 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
        finalFocus={() => (deletePlaylist.isSuccess ? false : (focusAfterCancel.current ?? true))}
        onKeyDown={handleKeyDown}
      >
        <AlertDialogHeader className="gap-1.5 px-5 pt-5 pb-0">
          <AlertDialogTitle>Delete {playlist.title}?</AlertDialogTitle>
          <AlertDialogDescription className="leading-4.5">
            {describeTracks(playlist.trackCount)}
          </AlertDialogDescription>
          <FieldError>{deletePlaylist.error?.message}</FieldError>
        </AlertDialogHeader>

        <AlertDialogFooter className="rounded-none border-t-0 bg-transparent px-5 pt-6 pb-5">
          <AlertDialogCancel
            className="h-7 ring-[0.5px] ring-separator inset-ring-0"
            disabled={deletePlaylist.isPending}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            aria-keyshortcuts={ariaKeyShortcuts(DIALOG_CHORDS.confirmDelete)}
            busy={deletePlaylist.isPending}
            className="h-7 font-semibold text-[#ffffff]"
            onClick={handleDelete}
            variant="danger"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function describeTracks(trackCount: number) {
  if (trackCount === 0) return "It has no tracks.";

  if (trackCount === 1) return "Its one track stays in your library.";

  return `Its ${trackCount.toLocaleString()} tracks stay in your library.`;
}
