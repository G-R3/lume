import { useRef, useState } from "react";
import { DuplicateTracksDialog } from "@/components/track-list/actions/duplicate-tracks-dialog";
import { toast } from "@/components/ui/toast";
import { usePlayback } from "@/hooks/use-playback";
import { usePlaylistCreation } from "@/hooks/use-playlist-creation";
import { useSetTracksLiked } from "@/lib/library-query";
import {
  useAddTracksToPlaylistMutation,
  useRemovePlaylistTracksMutation,
} from "@/lib/playlist-mutations";
import type { QueuePosition } from "@/lib/queue/commands";
import type { PlayableSource } from "@/lib/queue/model";
import {
  type AddRequest,
  type AddToPlaylistEvent,
  type AddToPlaylistFlow,
  describeAddition,
  type Destination,
  IDLE_FLOW,
  reduceAddToPlaylist,
  requestOf,
} from "@/components/track-list/actions/add-to-playlist-flow";
import type { SelectionAction } from "@/components/track-list/selection/selection-shortcuts";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

export type TrackAction =
  | { kind: Exclude<SelectionAction, "addToPlaylist">; target: ActionTarget }
  | { kind: "addToPlaylist"; target: ActionTarget; destination: Destination };

export function useTrackActions(source: PlayableSource) {
  const { enqueueTracks } = usePlayback();
  const { mutateAsync: setTracksLiked } = useSetTracksLiked();
  const { mutateAsync: removePlaylistTracks } = useRemovePlaylistTracksMutation();
  const { mutateAsync: addTracksToPlaylist } = useAddTracksToPlaylistMutation();
  const openPlaylistCreation = usePlaylistCreation();
  const [flow, setFlow] = useState<AddToPlaylistFlow>(IDLE_FLOW);
  const flowRef = useRef(flow);
  const queuedPicksRef = useRef<Extract<AddToPlaylistEvent, { type: "pick" }>[]>([]);
  const playlistTitle = source.kind === "playlist" ? source.title : null;

  const removeFromPlaylist = async (playlistId: number, target: ActionTarget) => {
    const count = target.entries.length;
    const title = playlistTitle ?? "playlist";

    const removedTitle =
      count === 1
        ? `Removed from ${title}`
        : `Removed ${count.toLocaleString()} tracks from ${title}`;

    const failedTitle =
      count === 1
        ? "Could not remove track from playlist"
        : "Could not remove tracks from playlist";

    const playlistTrackIds = target.entries.map((entry) => entry.sourceEntryId);

    // Removing every row unmounts this list, which drops per-call mutate callbacks.
    try {
      await removePlaylistTracks({ playlistId, playlistTrackIds });
      toast.add({ title: removedTitle, type: "success" });
    } catch (error) {
      let description = String(error);

      if (error instanceof Error) description = error.message;

      toast.add({
        description,
        priority: "high",
        title: failedTitle,
        type: "error",
      });
    }
  };

  const submitAddition = async (request: AddRequest) => {
    try {
      const result = await addTracksToPlaylist({
        duplicates: request.duplicates,
        playlistId: request.destination.playlistId,
        trackIds: request.trackIds,
      });

      applyFlowEvent({ result, type: "settled" });

      if (result.kind === "added") {
        toast.add({
          title: describeAddition(request, result.tracks.length),
          type: "success",
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const failedWhileChecking = flowRef.current.phase === "checking";

      applyFlowEvent({ message, type: "failed" });

      if (failedWhileChecking) {
        toast.add({
          description: message,
          priority: "high",
          title: `Could not add to ${request.destination.title}`,
          type: "error",
        });
      }
    }
  };

  const applyFlowEvent = (event: AddToPlaylistEvent) => {
    const previous = flowRef.current;
    const next = reduceAddToPlaylist(previous, event);

    if (next === previous) {
      if (event.type === "pick") queuedPicksRef.current.push(event);

      return false;
    }

    flowRef.current = next;
    setFlow(next);

    const request = requestOf(next);

    if (request) void submitAddition(request);

    const queuedPick = queuedPicksRef.current[0];

    if (queuedPick && (next.phase === "idle" || next.phase === "closed")) {
      queuedPicksRef.current.shift();
      applyFlowEvent(queuedPick);
    }

    return true;
  };

  const enqueue = (target: ActionTarget, position: QueuePosition) =>
    enqueueTracks(
      target.entries.map((entry) => entry.trackId),
      position,
    );

  const toggleLike = async (target: ActionTarget) => {
    try {
      await setTracksLiked({
        liked: target.entries.some((entry) => !entry.liked),
        trackIds: target.entries.map((entry) => entry.trackId),
      });
    } catch (error) {
      toast.add({
        description: error instanceof Error ? error.message : String(error),
        priority: "high",
        title: "Could not update like",
        type: "error",
      });
    }
  };

  const run = (action: TrackAction) => {
    const { target } = action;

    switch (action.kind) {
      case "addToQueue":
        enqueue(target, "end");

        return;
      case "playNext":
        enqueue(target, "start");

        return;
      case "like":
        void toggleLike(target);

        return;
      case "addToPlaylist":
        applyFlowEvent({ destination: action.destination, target, type: "pick" });

        return;
      case "createPlaylist":
        openPlaylistCreation({ target });

        return;
      case "removeFromPlaylist":
        if (target.context.kind === "playlist") {
          void removeFromPlaylist(target.context.playlistId, target);
        }
    }
  };

  const shown = flow.phase === "closed" ? flow.last : flow;

  const duplicatesDialog =
    shown.phase === "confirmingDuplicates" || shown.phase === "adding" ? (
      <DuplicateTracksDialog
        addingMode={flow.phase === "adding" ? flow.mode : null}
        confirmation={shown}
        error={shown.phase === "confirmingDuplicates" ? shown.error : null}
        onChoose={(mode) => applyFlowEvent({ mode, type: "choose" })}
        onDismiss={() => applyFlowEvent({ type: "dismiss" })}
        onExited={() => applyFlowEvent({ type: "exited" })}
        open={flow.phase === "confirmingDuplicates" || flow.phase === "adding"}
      />
    ) : null;

  return { duplicatesDialog, run };
}
