import {
  createContext,
  type DragEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { TrackArtworkStack } from "@/components/track-artwork";
import type { Destination } from "@/components/track-list/actions/add-to-playlist-flow";
import {
  createTrackDragStore,
  type TrackDragStore,
} from "@/components/track-list/actions/track-drag";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";
import { formatTrackCount } from "@/lib/format-track-count";

const TRACK_DRAG_TYPE = "application/x-lume-tracks";

type TrackDragContextValue = {
  previewRef: RefObject<HTMLDivElement | null>;
  store: TrackDragStore;
};

const TrackDragContext = createContext<TrackDragContextValue | null>(null);

function useTrackDragContext() {
  const context = useContext(TrackDragContext);

  if (!context) throw new Error("Track drag hooks must be used within TrackDragProvider");

  return context;
}

export function TrackDragProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createTrackDragStore);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const endDrag = () => store.dispatch({ type: "end" });

    window.addEventListener("dragend", endDrag);
    window.addEventListener("drop", endDrag);

    return () => {
      window.removeEventListener("dragend", endDrag);
      window.removeEventListener("drop", endDrag);
    };
  }, [store]);

  return (
    <TrackDragContext.Provider value={{ previewRef, store }}>
      {children}
      <TrackDragPreview ref={previewRef} store={store} />
    </TrackDragContext.Provider>
  );
}

export function useStartTrackDrag() {
  const { previewRef, store } = useTrackDragContext();

  return (
    event: DragEvent,
    target: ActionTarget,
    addToPlaylist: (destination: Destination) => void,
  ) => {
    const { dataTransfer } = event;

    dataTransfer.effectAllowed = "copy";
    dataTransfer.setData(TRACK_DRAG_TYPE, target.entries.map((entry) => entry.trackId).join(","));
    dataTransfer.setData("text/plain", target.entries.map((entry) => entry.title).join("\n"));
    flushSync(() => store.dispatch({ addToPlaylist, target, type: "start" }));

    if (previewRef.current) dataTransfer.setDragImage(previewRef.current, 0, 0);
  };
}

export function usePlaylistDropTarget(destination: Destination) {
  const { store } = useTrackDragContext();
  const { playlistId } = destination;

  const isDropTarget = useSyncExternalStore(store.subscribe, () => {
    const drag = store.getState();

    return drag.phase === "dragging" && drag.overPlaylistId === playlistId;
  });

  const acceptsDrag = (event: DragEvent) =>
    store.getState().phase === "dragging" && event.dataTransfer.types.includes(TRACK_DRAG_TYPE);

  const showDropTarget = (event: DragEvent) => {
    if (!acceptsDrag(event)) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    store.dispatch({ playlistId, type: "over" });
  };

  const dropTargetProps = {
    onDragEnter: showDropTarget,
    onDragLeave: (event: DragEvent) => {
      const { currentTarget, relatedTarget } = event;

      if (relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) return;

      store.dispatch({ playlistId, type: "leave" });
    },
    onDragOver: showDropTarget,
    onDrop: (event: DragEvent) => {
      if (!acceptsDrag(event)) return;

      event.preventDefault();
      store.dispatch({ destination, type: "drop" });
    },
  };

  return { dropTargetProps, isDropTarget };
}

function TrackDragPreview({
  ref,
  store,
}: {
  ref: RefObject<HTMLDivElement | null>;
  store: TrackDragStore;
}) {
  const drag = useSyncExternalStore(store.subscribe, store.getState);

  if (drag.phase !== "dragging") return null;

  const { entries } = drag.target;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 -left-[9999px] w-max pt-4 pr-8 pb-12 pl-4"
      data-slot="track-drag-preview"
      ref={ref}
    >
      <div className="flex h-7 items-center gap-1.5 rounded-lg bg-overlay pr-2.5 pl-[7px] shadow-menu">
        <TrackArtworkStack entries={entries} />
        <span className="max-w-60 truncate text-body font-[510] text-primary" dir="auto">
          {entries.length === 1 ? entries[0].title : formatTrackCount(entries.length)}
        </span>
      </div>
    </div>
  );
}
