import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  AddTracksToPlaylistInput,
  PlaylistCreationInput,
  PlaylistImageChange,
  PlaylistUpdateInput,
  RemovePlaylistTracksInput,
} from "@shared/library";
import { waitUntilLibraryRevisionShown } from "@/lib/library-query";
import { forgetViewSort } from "@/lib/view-sort";

export type PlaylistImageFileChange =
  | Exclude<PlaylistImageChange, { kind: "replace" }>
  | { kind: "replace"; file: Blob };

export function useCreatePlaylistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async ({
      image,
      ...creation
    }: Omit<PlaylistCreationInput, "image"> & { image: Blob | null }) => {
      const result = await window.lume.createPlaylist({
        ...creation,
        image: image && (await bytesOf(image)),
      });

      await waitUntilLibraryRevisionShown(queryClient, result.revision);

      return result;
    },
    onSuccess: ({ playlist }) => forgetViewSort({ kind: "playlist", playlistId: playlist.id }),
  });
}

export function useUpdatePlaylistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async ({
      image,
      ...update
    }: Omit<PlaylistUpdateInput, "image"> & { image: PlaylistImageFileChange }) => {
      const revision = await window.lume.updatePlaylist({
        ...update,
        image:
          image.kind === "replace" ? { kind: "replace", data: await bytesOf(image.file) } : image,
      });

      return waitUntilLibraryRevisionShown(queryClient, revision);
    },
  });
}

export function useDeletePlaylistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async (playlistId: number) =>
      waitUntilLibraryRevisionShown(queryClient, await window.lume.deletePlaylist(playlistId)),
    onSuccess: (_result, playlistId) => forgetViewSort({ kind: "playlist", playlistId }),
  });
}

export function useAddTracksToPlaylistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async (input: AddTracksToPlaylistInput) => {
      const result = await window.lume.addTracksToPlaylist(input);
      await waitUntilLibraryRevisionShown(queryClient, result.revision);

      return result;
    },
  });
}

export function useRemovePlaylistTracksMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async (input: RemovePlaylistTracksInput) =>
      waitUntilLibraryRevisionShown(queryClient, await window.lume.removePlaylistTracks(input)),
  });
}

async function bytesOf(file: Blob) {
  return new Uint8Array(await file.arrayBuffer());
}
