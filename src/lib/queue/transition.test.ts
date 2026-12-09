import {
  selectActiveSourceEntryId,
  selectCanGoNext,
  selectCurrentItem,
  selectPlaybackIntent,
  selectQueueView,
} from "./selectors";
import { expect, it } from "vite-plus/test";
import type { QueuePosition, QueueRandom } from "./commands";
import type { QueueState } from "./model";
import { transition } from "./transition";
import { queueContext } from "../../../tests/helpers/queue-context";
import { DEFAULT_SORT } from "../track-sort";

it("plays each manual addition before returning to the source", () => {
  const context = queueContext([1, 2, 3]);
  const source = { kind: "all-tracks" as const };
  const entries = [1, 2, 3].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );

  const withFirstAddition = transition(
    started,
    { type: "enqueueTracks", items: [{ trackId: 3, queueItemId: "manual-1" }], position: "end" },
    context,
  );

  const withBothAdditions = transition(
    withFirstAddition,
    { type: "enqueueTracks", items: [{ trackId: 3, queueItemId: "manual-2" }], position: "end" },
    context,
  );

  const firstNext = transition(withBothAdditions, { type: "next" }, context);
  const secondNext = transition(firstNext, { type: "next" }, context);
  const backToSource = transition(secondNext, { type: "next" }, context);

  expect([
    selectCurrentItem(firstNext)?.queueItemId,
    selectCurrentItem(secondNext)?.queueItemId,
    selectCurrentItem(backToSource)?.trackId,
  ]).toEqual(["manual-1", "manual-2", 2]);
});

it("keeps a queue reorder when the playlist later moves one occurrence", () => {
  const context = queueContext([1, 2, 3, 4, 5]);
  const source = { kind: "playlist" as const, playlistId: 1, title: "A–E" };
  const entries = [1, 2, 3, 4, 5].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );

  const reorderedQueue = transition(
    started,
    {
      type: "moveQueueItem",
      queueItemId: sourceQueueItemId(started, 2),
      to: "source",
      beforeQueueItemId: sourceQueueItemId(started, 4),
    },
    context,
  );

  expect(reorderedQueue?.sourceQueue.map((item) => item.trackId)).toEqual([3, 2, 4, 5]);

  const moveBefore = (state: typeof reorderedQueue, targetSourceEntryId: number, order: number[]) =>
    transition(
      state,
      {
        type: "sourceEntryMoved",
        playlistId: 1,
        sourceEntryId: 5,
        targetSourceEntryId,
        side: "before",
        orderedSourceEntryIds: order,
      },
      context,
    );

  const afterFirstMove = moveBefore(reorderedQueue, 4, [1, 2, 3, 5, 4]);
  expect(afterFirstMove?.sourceQueue.map((item) => item.trackId)).toEqual([3, 2, 5, 4]);

  const afterSecondMove = moveBefore(afterFirstMove, 3, [1, 2, 5, 3, 4]);
  expect(afterSecondMove?.sourceQueue.map((item) => item.trackId)).toEqual([5, 3, 2, 4]);

  const afterThirdMove = moveBefore(afterSecondMove, 2, [1, 5, 2, 3, 4]);
  expect(afterThirdMove?.sourceQueue.map((item) => item.trackId)).toEqual([3, 5, 2, 4]);
});

it("lets Previous visit source items skipped by a jump", () => {
  const context = queueContext([1, 2, 3, 4]);
  const entries = [1, 2, 3, 4].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source: { kind: "all-tracks" },
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );

  const jumped = transition(
    started,
    { type: "jumpTo", queueItemId: sourceQueueItemId(started, 4) },
    context,
  );

  const previousC = transition(jumped, { type: "previous" }, context);
  const previousB = transition(previousC, { type: "previous" }, context);
  const previousA = transition(previousB, { type: "previous" }, context);

  expect([
    selectCurrentItem(jumped)?.trackId,
    selectCurrentItem(previousC)?.trackId,
    selectCurrentItem(previousB)?.trackId,
    selectCurrentItem(previousA)?.trackId,
  ]).toEqual([4, 3, 2, 1]);
  expect(previousA?.sourceQueue.map((item) => item.trackId)).toEqual([2, 3, 4]);
});

it("skips unavailable source items after a manual jump and Previous", () => {
  const context = queueContext([1, 3, 4]);
  const entries = [1, 2, 3].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source: { kind: "all-tracks" },
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );

  const firstManual = transition(
    started,
    { type: "enqueueTracks", items: [{ trackId: 4, queueItemId: "manual-1" }], position: "end" },
    context,
  );

  const secondManual = transition(
    firstManual,
    { type: "enqueueTracks", items: [{ trackId: 4, queueItemId: "manual-2" }], position: "end" },
    context,
  );

  const jumped = transition(secondManual, { type: "jumpTo", queueItemId: "manual-2" }, context);

  expect(selectCurrentItem(jumped)?.queueItemId).toBe("manual-2");

  const previous = transition(jumped, { type: "previous" }, context);
  const next = transition(previous, { type: "next" }, context);

  expect(selectCurrentItem(previous)?.trackId).toBe(1);
  expect(selectCurrentItem(next)?.trackId).toBe(3);
});

it("keeps a moved manual item when its source is rebuilt", () => {
  const context = queueContext([1, 2, 3]);
  const source = { kind: "playlist" as const, playlistId: 1, title: "Playlist" };
  const entries = [1, 2, 3].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "first",
    },
    context,
  );

  const moved = transition(
    started,
    { type: "moveQueueItem", queueItemId: sourceQueueItemId(started, 2), to: "manual" },
    context,
  );

  expect(moved?.manualQueue.map((item) => item.trackId)).toEqual([2]);
  expect(moved?.sourceQueue.map((item) => item.trackId)).toEqual([3]);

  const rebuilt = transition(
    moved,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "second",
    },
    context,
  );

  expect(rebuilt?.manualQueue.map((item) => item.trackId)).toEqual([2]);
  expect(rebuilt?.sourceQueue.map((item) => item.trackId)).toEqual([2, 3]);
});

function sourceQueueItemId(state: QueueState | null, sourceEntryId: number) {
  const item = state?.sourceQueue.find(
    (candidate) =>
      candidate.origin.kind === "source" && candidate.origin.sourceEntryId === sourceEntryId,
  );

  if (!item) throw new Error(`Expected source entry ${sourceEntryId} in the queue`);

  return item.queueItemId;
}

it.each([
  { position: "start", expected: ["A", "B", "C", "X", "Y"] },
  { position: "end", expected: ["X", "Y", "A", "B", "C"] },
] as const)(
  "places a batch at the $position of the manual queue without touching playback",
  ({ position, expected }) => {
    const context = queueContext([1, 2, 3, 4, 5, 6]);
    const queued = enqueue(startedAt(1, context), ["X", "Y"], "end", context);

    const placed = enqueue(queued, ["A", "B", "C"], position, context);

    expect(placed?.manualQueue.map((item) => item.queueItemId)).toEqual(expected);
    expect(selectCurrentItem(placed)).toEqual(selectCurrentItem(queued));
    expect(selectPlaybackIntent(placed)).toBe(selectPlaybackIntent(queued));
    expect(placed?.sourceQueue).toEqual(queued?.sourceQueue);
    expect(placed?.previousSourceItems).toEqual(queued?.previousSourceItems);
  },
);

it("puts each Play next group ahead of earlier ones and plays them before resuming the source", () => {
  const context = queueContext([1, 2, 3, 4, 5, 6]);
  const queued = enqueue(startedAt(1, context), ["X", "Y"], "end", context);
  const firstGroup = enqueue(queued, ["A", "B", "C"], "start", context);

  const secondGroup = enqueue(firstGroup, ["D", "E"], "start", context);

  expect(secondGroup?.manualQueue.map((item) => item.queueItemId)).toEqual([
    "D",
    "E",
    "A",
    "B",
    "C",
    "X",
    "Y",
  ]);

  const played: (string | undefined)[] = [];
  let state = secondGroup;

  for (let step = 0; step < 8; step++) {
    state = transition(state, { type: "next" }, context);
    played.push(selectCurrentItem(state)?.queueItemId);
  }

  expect(played.slice(0, 7)).toEqual(["D", "E", "A", "B", "C", "X", "Y"]);
  expect(selectCurrentItem(state)?.trackId).toBe(2);
  expect(selectActiveSourceEntryId(state)).toBe(2);
});

it("keeps every duplicate track that arrives with a distinct id", () => {
  const context = queueContext([1, 2, 3]);

  const placed = transition(
    startedAt(1, context),
    {
      type: "enqueueTracks",
      items: [
        { trackId: 3, queueItemId: "first" },
        { trackId: 3, queueItemId: "second" },
        { trackId: 2, queueItemId: "third" },
      ],
      position: "start",
    },
    context,
  );

  expect(placed?.manualQueue.map((item) => [item.queueItemId, item.trackId])).toEqual([
    ["first", 3],
    ["second", 3],
    ["third", 2],
  ]);
});

it("starts the first Play next item of a stopped queue and queues the rest in order", () => {
  const context = queueContext([1, 2, 3, 4, 5, 6]);
  const ended = transition(startedAt(1, context), { type: "next" }, queueContext([1]));

  expect(ended).toMatchObject({ playback: { kind: "stopped" }, manualQueue: [] });

  const placed = enqueue(ended, ["A", "B", "C"], "start", context);

  expect(selectPlaybackIntent(placed)).toBe("playing");
  expect(selectCurrentItem(placed)?.queueItemId).toBe("A");
  expect(selectActiveSourceEntryId(placed)).toBeNull();
  expect(placed?.manualQueue.map((item) => item.queueItemId)).toEqual(["B", "C"]);

  const next = transition(placed, { type: "next" }, context);
  const back = transition(next, { type: "previous" }, context);
  expect(selectCurrentItem(back)?.trackId).toBe(6);
});

function startedAt(sourceEntryId: number, context: ReturnType<typeof queueContext>) {
  return transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source: { kind: "all-tracks" },
      entries: [1, 2, 3, 4, 5, 6].map((trackId) => ({ sourceEntryId: trackId, trackId })),
      start: { kind: "entry", sourceEntryId },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );
}

function enqueue(
  state: QueueState | null,
  ids: readonly string[],
  position: QueuePosition,
  context: ReturnType<typeof queueContext>,
) {
  return transition(
    state,
    {
      type: "enqueueTracks",
      items: ids.map((queueItemId, index) => ({ trackId: index + 3, queueItemId })),
      position,
    },
    context,
  );
}

it("plays a track now without changing the source, the upcoming tracks or the manual queue", () => {
  const context = queueContext([1, 2, 3, 4, 9]);
  const source = { kind: "playlist" as const, playlistId: 1, title: "A–D" };
  const entries = [1, 2, 3, 4].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 2 },
      shuffled: false,
      sessionId: "session",
    },
    context,
  );

  const queued = transition(
    started,
    { type: "enqueueTracks", items: [{ trackId: 4, queueItemId: "manual-1" }], position: "end" },
    context,
  );

  const playingNow = transition(
    queued,
    {
      type: "playNow",
      trackId: 9,
      queueItemId: "now",
      allTracks: { entries: [], sort: DEFAULT_SORT },
      sessionId: "unused",
    },
    context,
  );

  const viewBefore = selectQueueView(queued);
  const viewAfter = selectQueueView(playingNow);
  const afterNow = transition(playingNow, { type: "next" }, context);
  const backToCurrent = transition(playingNow, { type: "previous" }, context);

  expect({
    playing: selectCurrentItem(playingNow)?.trackId,
    source: viewAfter?.source,
    manualQueue: viewAfter?.manualQueue,
    sourceQueue: viewAfter?.sourceQueue,
    next: selectCurrentItem(afterNow)?.queueItemId,
    previous: selectCurrentItem(backToCurrent)?.trackId,
  }).toEqual({
    playing: 9,
    source,
    manualQueue: viewBefore?.manualQueue,
    sourceQueue: viewBefore?.sourceQueue,
    next: "manual-1",
    previous: 2,
  });
});

it("starts All tracks at the track when nothing has played yet", () => {
  const context = queueContext([1, 2, 3]);
  const entries = [3, 1, 2].map((trackId) => ({ sourceEntryId: trackId, trackId }));

  const playingNow = transition(
    null,
    {
      type: "playNow",
      trackId: 1,
      queueItemId: "now",
      allTracks: { entries, sort: DEFAULT_SORT },
      sessionId: "session",
    },
    context,
  );

  const view = selectQueueView(playingNow);

  expect({
    source: view?.source,
    playing: selectCurrentItem(playingNow)?.trackId,
    upcoming: view?.sourceQueue.map((item) => item.trackId),
  }).toEqual({ source: { kind: "all-tracks" }, playing: 1, upcoming: [2] });
});

function repeatingSession(available: number[], random?: QueueRandom) {
  const context = queueContext(available, random);
  const entries = [1, 2, 3].map((trackId) => ({ sourceEntryId: trackId * 10, trackId }));

  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source: { kind: "playlist", playlistId: 1, title: "Mix" },
      entries,
      start: { kind: "first-available" },
      shuffled: random !== undefined,
      sessionId: "session",
    },
    context,
  );

  return { context, state: transition(started, { type: "setRepeat", repeat: "all" }, context) };
}

it("starts the source again after its last track when repeat all is on", () => {
  const { context, state } = repeatingSession([1, 2, 3]);
  const atEnd = transition(transition(state, { type: "next" }, context), { type: "next" }, context);
  const wrapped = transition(atEnd, { type: "next" }, context);

  expect(selectCurrentItem(atEnd)?.trackId).toBe(3);
  expect(selectCanGoNext(atEnd, context.availableTrackIds)).toBe(true);
  expect(selectPlaybackIntent(wrapped)).toBe("playing");
  expect(selectCurrentItem(wrapped)?.trackId).toBe(1);
  expect(selectCurrentItem(wrapped)?.queueItemId).not.toBe(selectCurrentItem(state)?.queueItemId);
  expect(wrapped?.sourceQueue.map((item) => item.trackId)).toEqual([2, 3]);

  const back = transition(wrapped, { type: "previous" }, context);

  expect(selectCurrentItem(back)?.trackId).toBe(3);
});

it("shuffles the source again when repeat all wraps a shuffled session", () => {
  const reversed: QueueRandom = { shuffle: (entries) => [...entries].reverse(), index: () => 0 };
  const lastFirst: QueueRandom = { shuffle: (entries) => [...entries.slice(2), ...entries.slice(0, 2)], index: () => 0 };
  const { context, state } = repeatingSession([1, 2, 3], reversed);
  const atEnd = transition(transition(state, { type: "next" }, context), { type: "next" }, context);
  const wrapped = transition(atEnd, { type: "next" }, { ...context, random: lastFirst });

  expect(selectCurrentItem(atEnd)?.trackId).toBe(2);
  expect(selectCurrentItem(wrapped)?.trackId).toBe(3);
  expect(wrapped?.sourceQueue.map((item) => item.trackId)).toEqual([1, 2]);
});

it("skips unavailable tracks when repeat all wraps, and stops when none can play", () => {
  const { context, state } = repeatingSession([2, 3]);
  const atEnd = transition(state, { type: "next" }, context);
  const wrapped = transition(atEnd, { type: "next" }, context);

  expect(selectCurrentItem(wrapped)?.trackId).toBe(2);

  const nothingPlayable = queueContext([]);

  expect(transition(atEnd, { type: "next" }, nothingPlayable)?.playback.kind).toBe("stopped");
});

it("stops after the last track once repeat is turned off", () => {
  const { context, state } = repeatingSession([1, 2, 3]);
  const off = transition(state, { type: "setRepeat", repeat: "off" }, context);
  const atEnd = transition(transition(off, { type: "next" }, context), { type: "next" }, context);

  expect(selectCanGoNext(atEnd, context.availableTrackIds)).toBe(false);
  expect(transition(atEnd, { type: "next" }, context)?.playback.kind).toBe("stopped");
});

it("keeps repeat when a new session starts", () => {
  const { context, state } = repeatingSession([1, 2, 3]);

  const restarted = transition(
    state,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source: { kind: "liked" },
      entries: [{ sourceEntryId: 1, trackId: 1 }],
      start: { kind: "first-available" },
      shuffled: false,
      sessionId: "next",
    },
    context,
  );

  expect(restarted?.repeat).toBe("all");
});
