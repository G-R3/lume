import { useRef, useState } from "react";
import { DuplicateTracksDialog } from "@/components/track-list/actions/duplicate-tracks-dialog";
import { toast } from "@/components/ui/toast";
import { usePlayback } from "@/hooks/use-playback";
import { usePlaylistCreation } from "@/hooks/use-playlist-creation";
import { useTrackDetails } from "@/hooks/use-track-details";
import { useSetTracksLiked } from "@/lib/library-query";
import { showTrackInFolder } from "@/lib/show-track-in-folder";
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
import type { ActionTarget, TargetEntry } from "@/components/track-list/selection/track-selection";

const SINGLE_TRACK_ACTIONS = ["showDetails", "showInFolder"] as const;

type SingleTrackAction = (typeof SINGLE_TRACK_ACTIONS)[number];

export function isSingleTrackAction(action: SelectionAction): action is SingleTrackAction {
  return SINGLE_TRACK_ACTIONS.some((single) => single === action);
}

export type TrackAction =
  | {
      kind: Exclude<
        SelectionAction,
        "addToPlaylist" | "commandMenu" | "createPlaylist" | SingleTrackAction
      >;
      target: ActionTarget;
    }
  | { kind: "addToPlaylist"; target: ActionTarget; destination: Destination }
  | { kind: "createPlaylist"; target: ActionTarget; title?: string }
  | { kind: SingleTrackAction; entry: TargetEntry };

export function useTrackActions(source: PlayableSource) {
  const { enqueueTracks } = usePlayback();
  const { mutateAsync: setTracksLiked } = useSetTracksLiked();
  const { mutateAsync: removePlaylistTracks } = useRemovePlaylistTracksMutation();
  const { mutateAsync: addTracksToPlaylist } = useAddTracksToPlaylistMutation();
  const openPlaylistCreation = usePlaylistCreation();
  const { showTrackDetails } = useTrackDetails();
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
    switch (action.kind) {
      case "addToQueue":
        enqueue(action.target, "end");

        return;
      case "playNext":
        enqueue(action.target, "start");

        return;
      case "like":
        void toggleLike(action.target);

        return;
      case "addToPlaylist":
        applyFlowEvent({ destination: action.destination, target: action.target, type: "pick" });

        return;
      case "createPlaylist":
        openPlaylistCreation({ target: action.target, title: action.title });

        return;
      case "removeFromPlaylist":
        if (action.target.context.kind === "playlist") {
          void removeFromPlaylist(action.target.context.playlistId, action.target);
        }

        return;
      case "showDetails":
        showTrackDetails(action.entry.trackId);

        return;
      case "showInFolder":
        void showTrackInFolder({ id: action.entry.trackId, title: action.entry.title });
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
