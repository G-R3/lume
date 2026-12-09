import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { MusicLibrary, Track } from "@shared/library";
import { useMediaElement } from "@/hooks/use-media-element";
import { createPlaybackController } from "@/lib/playback-controller";
import { derivePlaybackNotices, type PlaybackNotice } from "@/lib/playback-notices";
import { derivePlaybackPhase, pausesOnToggle, type PlaybackPhase } from "@/lib/playback-phase";
import { createPlaylistReader } from "@/lib/playlist-query";
import type { PlayableSource, RepeatMode } from "@/lib/queue/model";
import {
  selectActiveSourceEntryId,
  selectActiveSource,
  selectCanGoNext,
  selectCurrentItem,
  selectDisplayItem,
  selectQueueView,
} from "@/lib/queue/selectors";

type PlaybackContextValue = Pick<
  ReturnType<typeof createPlaybackController>,
  | "applySourceChange"
  | "clearManualQueue"
  | "enqueueTracks"
  | "jumpToQueueItem"
  | "moveQueueItem"
  | "playNow"
  | "playSource"
  | "playSourceEntry"
  | "removeQueueItem"
  | "setRepeat"
  | "setShuffleEnabled"
  | "shufflePlay"
> & {
  shuffleEnabled: boolean;
  repeat: RepeatMode;
  activeQueueItemId: string | null;
  activeSourceEntryId: number | null;
  activeSource: PlayableSource | null;
  activeTrack: Track | null;
  canGoNext: boolean;
  duration: number;
  isMuted: boolean;
  notices: readonly PlaybackNotice[];
  phase: PlaybackPhase;
  queue: ReturnType<typeof selectQueueView>;
  isInitialized: boolean;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  syncLibrary: (library: MusicLibrary) => void;
  toggleMute: () => void;
  togglePlayback: () => void;
  volume: number;
};

type PlaybackTimeStore = ReturnType<typeof useMediaElement>["timeStore"];

const PlaybackContext = React.createContext<PlaybackContextValue | null>(null);

const PlaybackTimeContext = React.createContext<PlaybackTimeStore | null>(null);

export function usePlayback() {
  const context = useContext(PlaybackContext);

  if (!context) throw new Error("usePlayback must be used within PlaybackProvider");

  return context;
}

export function usePlaybackTime() {
  const store = useContext(PlaybackTimeContext);

  if (!store) throw new Error("usePlaybackTime must be used within PlaybackProvider");

  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export function PlaybackProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const controllerRef = useRef<ReturnType<typeof createPlaybackController> | null>(null);

  const media = useMediaElement({
    onEvent: (event) => controllerRef.current?.handleAudioEvent(event),
    onPosition: (position) => controllerRef.current?.onPosition(position),
  });

  const [controller] = useState(() =>
    createPlaybackController({
      audio: {
        load: media.load,
        readLivePosition: media.readLivePosition,
        play: media.play,
        pause: media.pause,
        seek: media.seek,
      },
      storage: window.lume.playbackSession,
      playlistReader: createPlaylistReader(queryClient),
      hasTrackFile: window.lume.hasTrackFile,
      random: Math.random,
    }),
  );

  controllerRef.current = controller;
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  useEffect(() => {
    window.addEventListener("beforeunload", controller.flush);

    return () => window.removeEventListener("beforeunload", controller.flush);
  }, [controller]);

  const current = selectCurrentItem(snapshot.queue);
  const displayItem = selectDisplayItem(snapshot.queue);
  const activeTrack = displayItem ? (snapshot.tracksById.get(displayItem.trackId) ?? null) : null;
  const activeSourceEntryId = selectActiveSourceEntryId(snapshot.queue);
  const activeSource = selectActiveSource(snapshot.queue);

  const duration = media.view.kind === "requested" ? media.view.duration : 0;

  const phase = useMemo(
    () =>
      derivePlaybackPhase(
        snapshot.queue,
        media.view,
        snapshot.availableTrackIds,
        snapshot.failures.track,
      ),
    [snapshot.queue, media.view, snapshot.availableTrackIds, snapshot.failures.track],
  );

  const notices = useMemo(
    () =>
      derivePlaybackNotices({
        queue: snapshot.queue,
        tracksById: snapshot.tracksById,
        failures: snapshot.failures,
        phase,
      }),
    [snapshot.queue, snapshot.tracksById, snapshot.failures, phase],
  );

  const togglePlayback = useCallback(
    () => (pausesOnToggle(phase) ? controller.pause() : controller.resume()),
    [controller, phase],
  );

  const contextValue = useMemo(
    () =>
      ({
        activeQueueItemId: current?.queueItemId ?? null,
        activeSourceEntryId,
        activeSource,
        activeTrack,
        canGoNext: selectCanGoNext(snapshot.queue, snapshot.availableTrackIds),
        applySourceChange: controller.applySourceChange,
        clearManualQueue: controller.clearManualQueue,
        enqueueTracks: controller.enqueueTracks,
        jumpToQueueItem: controller.jumpToQueueItem,
        moveQueueItem: controller.moveQueueItem,
        playNow: controller.playNow,
        playSource: controller.playSource,
        playSourceEntry: controller.playSourceEntry,
        removeQueueItem: controller.removeQueueItem,
        repeat: snapshot.queue?.repeat ?? "off",
        setRepeat: controller.setRepeat,
        setShuffleEnabled: controller.setShuffleEnabled,
        shufflePlay: controller.shufflePlay,
        shuffleEnabled: snapshot.queue?.shuffleEnabled ?? false,
        duration,
        isMuted: media.isMuted,
        notices,
        phase,
        queue: selectQueueView(snapshot.queue),
        isInitialized: snapshot.isInitialized,
        next: controller.next,
        previous: controller.previous,
        seek: controller.seek,
        setVolume: media.setVolume,
        syncLibrary: controller.syncLibrary,
        toggleMute: media.toggleMute,
        togglePlayback,
        volume: media.volume,
      }) satisfies PlaybackContextValue,
    [
      activeSourceEntryId,
      activeSource,
      activeTrack,
      duration,
      phase,
      media.isMuted,
      media.setVolume,
      media.toggleMute,
      media.volume,
      notices,
      snapshot.availableTrackIds,
      controller,
      current?.queueItemId,
      snapshot.queue,
      snapshot.isInitialized,
      togglePlayback,
    ],
  );

  return (
    <PlaybackContext.Provider value={contextValue}>
      <PlaybackTimeContext.Provider value={media.timeStore}>
        {children}
      </PlaybackTimeContext.Provider>
      {media.element}
    </PlaybackContext.Provider>
  );
}
