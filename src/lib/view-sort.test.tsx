// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { DEFAULT_SORT, trackSort, type SortField, type SortUpdate, type TrackSort } from "./track-sort";

const allTracks = { kind: "all-tracks" } as const;

const playlist = (playlistId: number) => ({ kind: "playlist", playlistId }) as const;

async function freshStore() {
  vi.resetModules();
  const store = await import("./view-sort");
  const { nextSort } = await import("./track-sort");

  return {
    ...store,
    step: (view: Parameters<typeof store.updateViewSort>[0], field: SortField) =>
      store.updateViewSort(view, (sort) => nextSort(sort, field)),
    nextSort,
  };
}

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

class MemoryStorage implements Storage {
  #values = new Map<string, string>();

  get length() {
    return this.#values.size;
  }

  clear() {
    this.#values.clear();
  }

  getItem(key: string) {
    return this.#values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.#values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.#values.delete(key);
  }

  setItem(key: string, value: string) {
    this.#values.set(key, value);
  }
}

beforeEach(() => {
  vi.stubGlobal("localStorage", new MemoryStorage());
});

describe("view sorts", () => {
  it("keeps Tracks and each playlist separate across a relaunch", async () => {
    const store = await freshStore();
    store.step(allTracks, "title");
    store.step(playlist(1), "duration");
    store.step(playlist(1), "duration");

    const relaunched = await freshStore();

    expect([
      relaunched.getViewSort(allTracks),
      relaunched.getViewSort(playlist(1)),
      relaunched.getViewSort(playlist(2)),
    ]).toEqual([trackSort("title", "asc"), trackSort("duration", "desc"), DEFAULT_SORT]);
  });

  it("stores nothing for the default sort", async () => {
    const store = await freshStore();
    store.step(allTracks, "album");
    expect(localStorage.getItem("lume:sort:all-tracks")).toBe("album:asc");

    store.step(allTracks, "album");
    store.step(allTracks, "album");

    expect(store.getViewSort(allTracks)).toEqual(DEFAULT_SORT);
    expect(localStorage.length).toBe(0);
  });

  it("saves each view under its own lume:sort key", async () => {
    const store = await freshStore();
    store.step(allTracks, "title");
    store.step(playlist(3), "duration");

    expect(localStorage.getItem("lume:sort:all-tracks")).toBe("title:asc");
    expect(localStorage.getItem("lume:sort:playlist:3")).toBe("duration:asc");
    expect(localStorage.length).toBe(2);
  });

  it.each(["garbage", "title", "title:sideways", ""])(
    "reads a stored %j as the default",
    async (raw) => {
      localStorage.setItem("lume:sort:playlist:4", raw);

      expect((await freshStore()).getViewSort(playlist(4))).toEqual(DEFAULT_SORT);
    },
  );

  it("forgets a playlist's sort, and forgetting twice changes nothing", async () => {
    const store = await freshStore();
    store.step(playlist(3), "title");
    store.forgetViewSort(playlist(3));
    store.forgetViewSort(playlist(3));

    expect(store.getViewSort(playlist(3))).toEqual(DEFAULT_SORT);
    expect(localStorage.getItem("lume:sort:playlist:3")).toBeNull();
    expect((await freshStore()).getViewSort(playlist(3))).toEqual(DEFAULT_SORT);
  });

  it("drops the old global sort key", async () => {
    localStorage.setItem("lume:track-sort", "title");
    await freshStore();

    expect(localStorage.getItem("lume:track-sort")).toBeNull();
  });

  it("updates from the latest sort even through a setter from an earlier render", async () => {
    const { nextSort, useViewSort } = await freshStore();
    const renders: TrackSort[] = [];
    let firstUpdateSort: ((update: SortUpdate) => void) | undefined;

    function Probe() {
      const [sort, updateSort] = useViewSort(allTracks);
      renders.push(sort);
      firstUpdateSort ??= updateSort;

      return null;
    }

    const root = createRoot(document.createElement("div"));
    onTestFinished(() => act(() => root.unmount()));
    act(() => root.render(<Probe />));

    act(() => {
      firstUpdateSort?.((sort) => nextSort(sort, "duration"));
      firstUpdateSort?.((sort) => nextSort(sort, "duration"));
    });

    expect(renders.at(-1)).toEqual(trackSort("duration", "desc"));
  });
});
