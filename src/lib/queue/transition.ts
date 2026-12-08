import type { QueueCommand, QueueContext, QueuePosition } from "./commands";
import {
  activeSourceEntryId,
  addUnique,
  allQueueItems,
  clearAnchorsTo,
  createSourceItems,
  historyWithCurrent,
  playItem,
  sourceStepItem,
} from "./items";
import type { QueueItem, QueueLane, QueueState, SourceEntry } from "./model";
import { selectSourceEntry, setShuffleEnabled } from "./shuffle";
import { sourceIdentity } from "./source";
import {
  appendSourceEntries,
  appendNewLibraryTracks,
  markSourceDeleted,
  moveSourceEntry,
  removeSourceEntries,
  renameSource,
} from "./source-edits";

export function transition(
  state: QueueState | null,
  command: QueueCommand,
  context: QueueContext,
): QueueState | null {
  if (command.type === "startSession") return startSession(state, command, context);

  if (command.type === "playNow") return playNow(state, command, context);

  if (!state) return null;

  switch (command.type) {
    case "setShuffleEnabled":
      return setShuffleEnabled(state, command.enabled, context.random);
    case "setRepeat":
      return state.repeat === command.repeat ? state : { ...state, repeat: command.repeat };
    case "selectSourceEntry":
      return selectSourceEntry(state, command, context.availableTrackIds);
    case "enqueueTracks":
      return enqueueTracks(state, command);
    case "jumpTo":
      return jumpTo(state, command.queueItemId, context.availableTrackIds);
    case "moveQueueItem":
      return moveQueueItem(state, command);
    case "removeQueueItem":
      return removeQueueItem(state, command.queueItemId);
    case "clearManualQueue":
      return state.manualQueue.length > 0 ? { ...state, manualQueue: [] } : state;
    case "next":
      return next(state, context);
    case "previous":
      return previous(state, context.availableTrackIds);
    case "playbackStarted":
      return state.playback.kind === "active" && state.playback.status !== "playing"
        ? { ...state, playback: { ...state.playback, status: "playing" } }
        : state;
    case "playbackPaused":
      return state.playback.kind === "active" && state.playback.status !== "paused"
        ? { ...state, playback: { ...state.playback, status: "paused" } }
        : state;
    case "sourceEntriesAdded":
      return appendSourceEntries(state, command, context.random);
    case "sourceEntriesRemoved":
      return removeSourceEntries(state, command);
    case "sourceEntryMoved":
      return moveSourceEntry(state, command);
    case "sourceRenamed":
      return renameSource(state, command);
    case "sourceDeleted":
      return markSourceDeleted(state, command);
    case "libraryRescanned":
      return appendNewLibraryTracks(state, command);
  }
}

function startSession(
  previous: QueueState | null,
  command: Extract<QueueCommand, { type: "startSession" }>,
  { availableTrackIds, random }: QueueContext,
): QueueState | null {
  const { entries, start } = command;

  if (new Set(entries.map((entry) => entry.sourceEntryId)).size !== entries.length) return previous;

  const isAvailable = (entry: SourceEntry) => availableTrackIds.has(entry.trackId);

  const requestedStart =
    start.kind === "entry"
      ? entries.find((entry) => entry.sourceEntryId === start.sourceEntryId && isAvailable(entry))
      : entries.find(isAvailable);

  if (!requestedStart) return previous;

  const order = command.shuffled ? random.shuffle(entries) : entries;

  const startEntry =
    start.kind === "random" ? (order.find(isAvailable) ?? requestedStart) : requestedStart;

  const items = createSourceItems(
    previous,
    entries,
    sourceIdentity(command.source),
    command.sessionId,
  );

  const startIndex = entries.findIndex((entry) => entry.sourceEntryId === startEntry.sourceEntryId);
  const startItem = items[startIndex];

  return {
    sessionId: command.sessionId,
    source: command.source,
    tracking:
      command.filter === null
        ? { kind: "follows-source" }
        : { kind: "frozen", filter: command.filter },
    sort: command.sort,
    sourceEntries: [...entries],
    sourcePosition: { kind: "entry", sourceEntryId: startEntry.sourceEntryId },
    shuffleEnabled: command.shuffled,
    repeat: previous?.repeat ?? "off",
    playback: playItem(startItem, "source-step", command.paused ? "paused" : "playing"),
    manualQueue: previous?.manualQueue ?? [],
    sourceQueue: command.shuffled
      ? reorderItems(entries, items, order).filter((item) => item !== startItem)
      : items.slice(startIndex + 1),
    previousSourceItems: command.shuffled ? [] : items.slice(0, startIndex),
    suppressedSourceEntryIds: [],
  };
}

function reorderItems(
  entries: readonly SourceEntry[],
  items: readonly QueueItem[],
  order: readonly SourceEntry[],
) {
  const itemsByEntry = new Map(entries.map((entry, index) => [entry.sourceEntryId, items[index]]));

  return order.flatMap((entry) => itemsByEntry.get(entry.sourceEntryId) ?? []);
}

function enqueueTracks(
  state: QueueState,
  command: Extract<QueueCommand, { type: "enqueueTracks" }>,
): QueueState {
  const usedIds = new Set(allQueueItems(state).map((item) => item.queueItemId));

  const items = command.items.flatMap(({ trackId, queueItemId }): QueueItem[] => {
    if (usedIds.has(queueItemId)) return [];
    usedIds.add(queueItemId);

    return [{ queueItemId, trackId, origin: { kind: "manual" } }];
  });

  const [first, ...rest] = items;

  if (!first) return state;

  if (state.playback.kind === "stopped") {
    return {
      ...state,
      playback: playItem(first, "standalone"),
      manualQueue: placeInManualQueue(state.manualQueue, rest, command.position),
    };
  }

  return { ...state, manualQueue: placeInManualQueue(state.manualQueue, items, command.position) };
}

function playNow(
  state: QueueState | null,
  command: Extract<QueueCommand, { type: "playNow" }>,
  context: QueueContext,
): QueueState | null {
  const { trackId, queueItemId } = command;

  if (!state) {
    return startSession(
      null,
      {
        type: "startSession",
        source: { kind: "all-tracks" },
        entries: command.allTracks.entries,
        filter: null,
        sort: command.allTracks.sort,
        sessionId: command.sessionId,
        start: { kind: "entry", sourceEntryId: trackId },
        shuffled: false,
      },
      context,
    );
  }

  if (
    !context.availableTrackIds.has(trackId) ||
    allQueueItems(state).some((item) => item.queueItemId === queueItemId)
  ) {
    return state;
  }

  return {
    ...state,
    playback: playItem({ queueItemId, trackId, origin: { kind: "manual" } }, "standalone"),
    previousSourceItems: historyWithCurrent(state),
  };
}

function placeInManualQueue(
  manualQueue: readonly QueueItem[],
  items: readonly QueueItem[],
  position: QueuePosition,
) {
  return position === "start" ? [...items, ...manualQueue] : [...manualQueue, ...items];
}

function next(state: QueueState, context: QueueContext): QueueState {
  const { availableTrackIds } = context;
  const previousSourceItems = historyWithCurrent(state);
  const manualIndex = state.manualQueue.findIndex((item) => availableTrackIds.has(item.trackId));

  if (manualIndex !== -1) {
    const item = state.manualQueue[manualIndex];

    return {
      ...state,
      playback: playItem(item, "standalone"),
      manualQueue: state.manualQueue.slice(manualIndex + 1),
      previousSourceItems,
    };
  }

  const sourceIndex = state.sourceQueue.findIndex((item) => availableTrackIds.has(item.trackId));

  if (sourceIndex !== -1) {
    const item = state.sourceQueue[sourceIndex];

    return {
      ...state,
      sourcePosition: sourcePositionForItem(state, item),
      playback: playItem(item, "source-step"),
      manualQueue: [],
      previousSourceItems: [...previousSourceItems, ...state.sourceQueue.slice(0, sourceIndex)],
      sourceQueue: state.sourceQueue.slice(sourceIndex + 1),
    };
  }

  const history = [...previousSourceItems, ...state.sourceQueue];

  return (
    (state.repeat === "all" && startSourceAgain(state, history, context)) || {
      ...state,
      playback:
        state.playback.kind === "active"
          ? { kind: "stopped", lastPlayed: state.playback.current }
          : state.playback,
      manualQueue: [],
      previousSourceItems: history,
      sourceQueue: [],
    }
  );
}

function startSourceAgain(
  state: QueueState,
  history: readonly QueueItem[],
  { availableTrackIds, random }: QueueContext,
): QueueState | null {
  const entries = state.shuffleEnabled ? random.shuffle(state.sourceEntries) : state.sourceEntries;
  const startIndex = entries.findIndex((entry) => availableTrackIds.has(entry.trackId));

  if (startIndex === -1) return null;

  const items = createSourceItems(state, entries, sourceIdentity(state.source), state.sessionId);

  return {
    ...state,
    sourcePosition: { kind: "entry", sourceEntryId: entries[startIndex].sourceEntryId },
    playback: playItem(items[startIndex], "source-step"),
    manualQueue: [],
    previousSourceItems: [...history, ...items.slice(0, startIndex)],
    sourceQueue: items.slice(startIndex + 1),
    suppressedSourceEntryIds: [],
  };
}

function previous(state: QueueState, availableTrackIds: ReadonlySet<number>): QueueState {
  const previousIndex = state.previousSourceItems.findLastIndex((item) =>
    availableTrackIds.has(item.trackId),
  );

  if (previousIndex === -1) return state;

  const item = state.previousSourceItems[previousIndex];
  const sourceStep = sourceStepItem(state);

  return {
    ...state,
    sourcePosition: sourcePositionForItem(state, item),
    playback: playItem(item, "source-step"),
    previousSourceItems: state.previousSourceItems.slice(0, previousIndex),
    sourceQueue: [
      ...state.previousSourceItems.slice(previousIndex + 1),
      ...(sourceStep ? [sourceStep] : []),
      ...state.sourceQueue,
    ],
  };
}

function jumpTo(
  state: QueueState,
  queueItemId: string,
  availableTrackIds: ReadonlySet<number>,
): QueueState {
  const manualIndex = state.manualQueue.findIndex((item) => item.queueItemId === queueItemId);

  if (manualIndex !== -1) {
    const item = state.manualQueue[manualIndex];

    if (!availableTrackIds.has(item.trackId)) return state;

    return {
      ...state,
      playback: playItem(item, "standalone"),
      manualQueue: state.manualQueue.slice(manualIndex + 1),
      previousSourceItems: historyWithCurrent(state),
    };
  }

  const sourceIndex = state.sourceQueue.findIndex((item) => item.queueItemId === queueItemId);

  if (sourceIndex === -1) return state;
  const item = state.sourceQueue[sourceIndex];

  if (!availableTrackIds.has(item.trackId)) return state;

  return {
    ...state,
    sourcePosition: sourcePositionForItem(state, item),
    playback: playItem(item, "source-step"),
    previousSourceItems: [...historyWithCurrent(state), ...state.sourceQueue.slice(0, sourceIndex)],
    sourceQueue: state.sourceQueue.slice(sourceIndex + 1),
  };
}

function removeQueueItem(state: QueueState, queueItemId: string): QueueState {
  if (state.manualQueue.some((item) => item.queueItemId === queueItemId)) {
    return {
      ...state,
      manualQueue: state.manualQueue.filter((item) => item.queueItemId !== queueItemId),
    };
  }

  const item = state.sourceQueue.find((candidate) => candidate.queueItemId === queueItemId);

  if (!item) return state;

  const removedEntryId = activeSourceEntryId(state, item);

  if (removedEntryId === null)
    return {
      ...state,
      sourceQueue: state.sourceQueue.filter((candidate) => candidate.queueItemId !== queueItemId),
    };

  const isRemovedEntry = (candidate: QueueItem) =>
    activeSourceEntryId(state, candidate) === removedEntryId;

  return {
    ...state,
    playback:
      state.playback.kind === "active" && isRemovedEntry(state.playback.current)
        ? { ...state.playback, role: "standalone" }
        : state.playback,
    previousSourceItems: state.previousSourceItems.filter((previous) => !isRemovedEntry(previous)),
    sourceQueue: clearAnchorsTo(
      state,
      state.sourceQueue.filter((candidate) => !isRemovedEntry(candidate)),
      item,
    ),
    suppressedSourceEntryIds: addUnique(state.suppressedSourceEntryIds, removedEntryId),
  };
}

function moveQueueItem(
  state: QueueState,
  command: Extract<QueueCommand, { type: "moveQueueItem" }>,
): QueueState {
  const from: QueueLane = state.manualQueue.some((item) => item.queueItemId === command.queueItemId)
    ? "manual"
    : "source";

  const fromQueue = from === "manual" ? state.manualQueue : state.sourceQueue;
  const item = fromQueue.find((candidate) => candidate.queueItemId === command.queueItemId);

  if (!item || command.beforeQueueItemId === item.queueItemId) return state;

  const manualQueue =
    from === "manual"
      ? state.manualQueue.filter((candidate) => candidate.queueItemId !== item.queueItemId)
      : [...state.manualQueue];

  const sourceQueue =
    from === "source"
      ? clearAnchorsTo(
          state,
          state.sourceQueue.filter((candidate) => candidate.queueItemId !== item.queueItemId),
          item,
        )
      : [...state.sourceQueue];

  const destination = command.to === "manual" ? manualQueue : sourceQueue;

  const insertionIndex = command.beforeQueueItemId
    ? destination.findIndex((candidate) => candidate.queueItemId === command.beforeQueueItemId)
    : destination.length;

  if (insertionIndex === -1) return state;

  const sourceEntryId = activeSourceEntryId(state, item);

  destination.splice(insertionIndex, 0, {
    ...item,
    anchor:
      command.to === "source" && sourceEntryId === null
        ? findSourceAnchor(state, sourceQueue, insertionIndex)
        : undefined,
  });

  const suppressedSourceEntryIds =
    sourceEntryId === null
      ? state.suppressedSourceEntryIds
      : command.to === "manual"
        ? addUnique(state.suppressedSourceEntryIds, sourceEntryId)
        : state.suppressedSourceEntryIds.filter((id) => id !== sourceEntryId);

  return { ...state, manualQueue, sourceQueue, suppressedSourceEntryIds };
}

function sourcePositionForItem(state: QueueState, item: QueueItem) {
  const sourceEntryId = activeSourceEntryId(state, item);

  return sourceEntryId === null ? state.sourcePosition : { kind: "entry" as const, sourceEntryId };
}

function findSourceAnchor(
  state: QueueState,
  sourceQueue: readonly QueueItem[],
  insertionIndex: number,
) {
  for (let index = insertionIndex; index < sourceQueue.length; index++) {
    const sourceEntryId = activeSourceEntryId(state, sourceQueue[index]);

    if (sourceEntryId !== null) return { sourceEntryId, side: "before" as const };
  }

  for (let index = insertionIndex - 1; index >= 0; index--) {
    const sourceEntryId = activeSourceEntryId(state, sourceQueue[index]);

    if (sourceEntryId !== null) return { sourceEntryId, side: "after" as const };
  }

  return undefined;
}
