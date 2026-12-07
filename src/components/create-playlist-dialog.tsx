import { ArrowElbowDownLeftIcon, XIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { type ComponentProps, type KeyboardEvent, useRef, useState } from "react";
import { PlaylistImagePicker } from "@/components/playlist-image-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Textarea } from "@/components/ui/textarea";
import { ariaKeyShortcuts, DIALOG_CHORDS, matchesChord } from "@/lib/keyboard-shortcuts";
import { playlistCover } from "@/lib/playlist-cover";
import { useCreatePlaylistMutation } from "@/lib/playlist-mutations";
import {
  normalizePlaylistText,
  PLAYLIST_DESCRIPTION_MAX_LENGTH,
  PLAYLIST_TITLE_MAX_LENGTH,
} from "@shared/playlist-text";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

export type PlaylistCreationRequest = {
  finalFocus?: ComponentProps<typeof DialogContent>["finalFocus"];
  target: ActionTarget | null;
  title?: string;
};

type ImageDraft =
  | { kind: "unchanged" }
  | { kind: "removed" }
  | { kind: "chosen"; file: File; previewUrl: string };

export function CreatePlaylistDialog({
  onOpenChange,
  open,
  request,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  request: PlaylistCreationRequest;
}) {
  const { finalFocus, target, title: requestedTitle } = request;
  const entries = target?.entries ?? [];
  const isGroup = entries.length > 1;
  const navigate = useNavigate();
  const [titleError, setTitleError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const createPlaylist = useCreatePlaylistMutation();
  const createdId = createPlaylist.data?.playlist.id;
  const [imageDraft, setImageDraft] = useState<ImageDraft>({ kind: "unchanged" });

  const replaceImageDraft = (next: ImageDraft) => {
    if (imageDraft.kind === "chosen") URL.revokeObjectURL(imageDraft.previewUrl);
    setImageDraft(next);
  };

  const cover = playlistCover(
    imageDraft.kind === "chosen" ? imageDraft.previewUrl : null,
    entries.map((entry) => entry.artworkUrl),
  );

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && createPlaylist.isPending) return;

    if (!nextOpen) {
      formRef.current?.reset();
      setTitleError(null);
      createPlaylist.reset();
    }

    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;

    const { description, title } = normalizePlaylistText({
      description: descriptionRef.current?.value ?? null,
      title: titleRef.current?.value ?? "",
    });

    if (title.length === 0) {
      setTitleError("Give the playlist a title.");
      titleRef.current?.focus();

      return;
    }

    setTitleError(null);

    const image =
      imageDraft.kind === "chosen" ? new Uint8Array(await imageDraft.file.arrayBuffer()) : null;

    createPlaylist.mutate(
      {
        description,
        image,
        title,
        trackIds: entries.map((entry) => entry.trackId),
      },
      {
        onSuccess: (result) => {
          form.reset();
          onOpenChange(false);
          void navigate({
            params: { playlistId: result.playlist.id },
            to: "/playlists/$playlistId",
          });
        },
      },
    );
  };

  const handleDescriptionKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (matchesChord(DIALOG_CHORDS.submitDescription, event)) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  return (
    <Dialog
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) replaceImageDraft({ kind: "unchanged" });
      }}
      open={open}
    >
      <DialogContent
        className="top-33 w-120 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
        finalFocus={
          createdId === undefined
            ? finalFocus
            : () => document.querySelector<HTMLElement>(`[data-playlist-id="${createdId}"]`)
        }
        initialFocus={() => {
          titleRef.current?.focus();
          titleRef.current?.select();

          return false;
        }}
      >
        <div className="flex h-11 items-center pr-2.5 pl-5">
          <DialogTitle className="flex h-5.5 items-center rounded-full bg-separator px-2 text-meta font-normal text-secondary">
            {isGroup
              ? `New playlist from ${entries.length.toLocaleString()} tracks`
              : "New playlist"}
          </DialogTitle>
          <DialogClose
            disabled={createPlaylist.isPending}
            render={
              <Button aria-label="Close" className="ml-auto" size="icon-compact" variant="ghost">
                <XIcon className="size-3" weight="bold" />
              </Button>
            }
          />
        </div>
        <form
          className="flex gap-4 px-5 pt-1 pb-2"
          id="create-playlist"
          noValidate
          onSubmit={handleSubmit}
          ref={formRef}
        >
          <PlaylistImagePicker
            cover={cover}
            onChoose={(file) =>
              replaceImageDraft({ kind: "chosen", file, previewUrl: URL.createObjectURL(file) })
            }
            onRemove={() => replaceImageDraft({ kind: "removed" })}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1.5">
            <Input
              aria-describedby={titleError ? "title-error" : undefined}
              aria-invalid={titleError ? true : undefined}
              aria-label="Title"
              className="h-7 bg-transparent px-0 text-dialog font-bold caret-primary inset-ring-0 hover:not-disabled:bg-transparent"
              defaultValue={
                requestedTitle?.slice(0, PLAYLIST_TITLE_MAX_LENGTH) ??
                (isGroup
                  ? "Playlist"
                  : (entries[0]?.title.trim().slice(0, PLAYLIST_TITLE_MAX_LENGTH) ?? ""))
              }
              maxLength={PLAYLIST_TITLE_MAX_LENGTH}
              name="title"
              onChange={() => setTitleError(null)}
              ref={titleRef}
              required
            />
            {titleError && (
              <p className="text-meta text-danger" id="title-error">
                {titleError}
              </p>
            )}
            <Textarea
              aria-keyshortcuts={ariaKeyShortcuts(DIALOG_CHORDS.submitDescription)}
              aria-label="Description"
              className="min-h-0 bg-transparent p-0 text-body leading-4.5 caret-primary inset-ring-0 hover:not-disabled:bg-transparent"
              maxLength={PLAYLIST_DESCRIPTION_MAX_LENGTH}
              name="description"
              onKeyDown={handleDescriptionKeyDown}
              placeholder="What’s it for?"
              ref={descriptionRef}
            />
          </div>
        </form>
        <FieldError className="px-5">{createPlaylist.error?.message}</FieldError>
        <div className="flex justify-end px-5 pt-4 pb-5">
          <Button
            busy={createPlaylist.isPending}
            className="h-7 font-semibold has-data-[slot=kbd]:pr-1.5"
            form="create-playlist"
            type="submit"
            variant="primary"
          >
            Create
            <Kbd
              aria-hidden="true"
              className="h-4.5 min-w-4.5 rounded-xs px-0.75 bg-(--color-text-inverse)/10 text-inverse/60"
              variant="inverse"
            >
              <ArrowElbowDownLeftIcon className="size-3" weight="bold" />
            </Kbd>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
