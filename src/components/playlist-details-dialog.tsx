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
import {
  type PlaylistImageFileChange,
  useCreatePlaylistMutation,
  useUpdatePlaylistMutation,
} from "@/lib/playlist-mutations";
import type { PlaylistDetails } from "@shared/library";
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

export type PlaylistDetailsDialogMode =
  | { kind: "create"; request: PlaylistCreationRequest }
  | { kind: "edit"; playlist: PlaylistDetails; trackArtworkUrls: readonly (string | null)[] };

type ImageDraft =
  | { kind: "unchanged" }
  | { kind: "removed" }
  | { kind: "chosen"; file: File; previewUrl: string };

export function PlaylistDetailsDialog({
  mode,
  onOpenChange,
  open,
}: {
  mode: PlaylistDetailsDialogMode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const entries = mode.kind === "create" ? (mode.request.target?.entries ?? []) : [];
  const isGroup = entries.length > 1;
  const navigate = useNavigate();
  const [titleError, setTitleError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const createPlaylist = useCreatePlaylistMutation();
  const updatePlaylist = useUpdatePlaylistMutation();
  const submission = mode.kind === "create" ? createPlaylist : updatePlaylist;
  const createdId = createPlaylist.data?.playlist.id;
  const [imageDraft, setImageDraft] = useState<ImageDraft>({ kind: "unchanged" });
  const isSubmittingRef = useRef(false);

  const replaceImageDraft = (next: ImageDraft) => {
    if (imageDraft.kind === "chosen") URL.revokeObjectURL(imageDraft.previewUrl);
    setImageDraft(next);
  };

  const storedImageUrl = mode.kind === "edit" ? mode.playlist.imageUrl : null;

  const cover = playlistCover(
    imageDraft.kind === "chosen"
      ? imageDraft.previewUrl
      : imageDraft.kind === "removed"
        ? null
        : storedImageUrl,
    mode.kind === "edit" ? mode.trackArtworkUrls : entries.map((entry) => entry.artworkUrl),
  );

  const defaultTitle =
    mode.kind === "edit"
      ? mode.playlist.title
      : (mode.request.title?.slice(0, PLAYLIST_TITLE_MAX_LENGTH) ??
        (isGroup
          ? "Playlist"
          : (entries[0]?.title.trim().slice(0, PLAYLIST_TITLE_MAX_LENGTH) ?? "")));

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && submission.isPending) return;

    if (!nextOpen) {
      formRef.current?.reset();
      setTitleError(null);
      submission.reset();
    }

    onOpenChange(nextOpen);
  };

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmittingRef.current) return;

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
    isSubmittingRef.current = true;

    const settle = () => {
      isSubmittingRef.current = false;
    };

    if (mode.kind === "edit") {
      updatePlaylist.mutate(
        { description, image: imageChangeOf(imageDraft), playlistId: mode.playlist.id, title },
        { onSettled: settle, onSuccess: () => onOpenChange(false) },
      );

      return;
    }

    createPlaylist.mutate(
      {
        description,
        image: imageDraft.kind === "chosen" ? imageDraft.file : null,
        title,
        trackIds: entries.map((entry) => entry.trackId),
      },
      {
        onSettled: settle,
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
          mode.kind === "edit"
            ? undefined
            : createdId === undefined
              ? mode.request.finalFocus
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
            {mode.kind === "edit"
              ? "Edit playlist"
              : isGroup
                ? `New playlist from ${entries.length.toLocaleString()} tracks`
                : "New playlist"}
          </DialogTitle>
          <DialogClose
            disabled={submission.isPending}
            render={
              <Button aria-label="Close" className="ml-auto" size="icon-compact" variant="ghost">
                <XIcon className="size-3" weight="bold" />
              </Button>
            }
          />
        </div>
        <form
          className="flex gap-4 px-5 pt-1 pb-2"
          id="playlist-details"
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
              defaultValue={defaultTitle}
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
              defaultValue={mode.kind === "edit" ? (mode.playlist.description ?? "") : undefined}
              maxLength={PLAYLIST_DESCRIPTION_MAX_LENGTH}
              name="description"
              onKeyDown={handleDescriptionKeyDown}
              placeholder="What’s it for?"
              ref={descriptionRef}
            />
          </div>
        </form>
        <FieldError className="px-5">{submission.error?.message}</FieldError>
        <div className="flex justify-end px-5 pt-4 pb-5">
          <Button
            busy={submission.isPending}
            className="h-7 font-semibold has-data-[slot=kbd]:pr-1.5"
            form="playlist-details"
            type="submit"
            variant="primary"
          >
            {mode.kind === "edit" ? "Save" : "Create"}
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

function imageChangeOf(draft: ImageDraft): PlaylistImageFileChange {
  switch (draft.kind) {
    case "unchanged":
      return { kind: "keep" };
    case "removed":
      return { kind: "remove" };
    case "chosen":
      return { kind: "replace", file: draft.file };
  }
}
