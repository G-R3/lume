// @vitest-environment happy-dom

import { createElement, StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  SELECT_ALL_CHORD,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import {
  ariaKeyShortcuts,
  DIALOG_CHORDS,
  type GlobalShortcutId,
  GLOBAL_SHORTCUTS,
  listShortcuts,
  matchesChord,
  type PlatformChord,
  resolveChord,
  useGlobalShortcuts,
} from "./keyboard-shortcuts";

type Actions = Partial<Record<GlobalShortcutId, () => void>>;

let root: Root | null = null;

afterEach(() => {
  if (root) flushSync(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function mountShortcuts(actions: Actions, isMac = false) {
  vi.stubGlobal("lume", { isMac });

  function TestShortcuts() {
    useGlobalShortcuts(actions);

    return null;
  }

  root = createRoot(document.body.appendChild(document.createElement("div")));
  flushSync(() => root?.render(createElement(StrictMode, null, createElement(TestShortcuts))));
}

function press(target: EventTarget, eventInit: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...eventInit });
  target.dispatchEvent(event);

  return event;
}

function counter() {
  const calls = { count: 0 };

  return [calls, () => calls.count++] as const;
}

describe("global shortcut matching", () => {
  it.each([
    { description: "Space", id: "togglePlayback", eventInit: { key: " " } },
    {
      description: "Command+ArrowRight",
      id: "nextTrack",
      eventInit: { key: "ArrowRight", metaKey: true },
    },
    {
      description: "letters without case sensitivity",
      id: "toggleSidebar",
      eventInit: { key: "B", metaKey: true },
    },
    {
      description: "Command+F",
      id: "focusFilter",
      eventInit: { key: "f", metaKey: true },
    },
  ] as const)("matches $description using event.key", ({ id, eventInit }) => {
    const [calls, action] = counter();
    mountShortcuts({ [id]: action }, true);

    const event = press(document.body, eventInit);

    expect(calls.count).toBe(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it.each([
    {
      description: "Control on macOS",
      isMac: true,
      matchingEventInit: { key: "b", metaKey: true },
      unexpectedEventInit: { ctrlKey: true, key: "b" },
    },
    {
      description: "Command on other platforms",
      isMac: false,
      matchingEventInit: { ctrlKey: true, key: "b" },
      unexpectedEventInit: { key: "b", metaKey: true },
    },
    {
      description: "Control alongside Command on macOS",
      isMac: true,
      matchingEventInit: { key: "b", metaKey: true },
      unexpectedEventInit: { ctrlKey: true, key: "b", metaKey: true },
    },
    {
      description: "Command alongside Control on other platforms",
      isMac: false,
      matchingEventInit: { ctrlKey: true, key: "b" },
      unexpectedEventInit: { ctrlKey: true, key: "b", metaKey: true },
    },
    {
      description: "an extra Shift key on macOS",
      isMac: true,
      matchingEventInit: { key: "b", metaKey: true },
      unexpectedEventInit: { key: "b", metaKey: true, shiftKey: true },
    },
    {
      description: "an extra Alt key on other platforms",
      isMac: false,
      matchingEventInit: { ctrlKey: true, key: "b" },
      unexpectedEventInit: { altKey: true, ctrlKey: true, key: "b" },
    },
  ])("rejects $description", (testCase) => {
    const [calls, action] = counter();
    mountShortcuts({ toggleSidebar: action }, testCase.isMac);

    const matchingEvent = press(document.body, testCase.matchingEventInit);
    const unexpectedEvent = press(document.body, testCase.unexpectedEventInit);

    expect(calls.count).toBe(1);
    expect(matchingEvent.defaultPrevented).toBe(true);
    expect(unexpectedEvent.defaultPrevented).toBe(false);
  });

  it("ignores chords whose action the caller did not provide", () => {
    const [calls, action] = counter();
    mountShortcuts({ togglePlayback: action });

    const event = press(document.body, { key: "m" });

    expect(calls.count).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe("global shortcut event policy", () => {
  it.each(["input", "textarea", "select"])("allows native behavior in a %s", (tag) => {
    const [calls, action] = counter();
    const element = document.body.appendChild(document.createElement(tag));
    mountShortcuts({ togglePlayback: action });

    const matchingEvent = press(document.body, { key: " " });
    const editableEvent = press(element, { key: " " });

    expect(calls.count).toBe(1);
    expect(matchingEvent.defaultPrevented).toBe(true);
    expect(editableEvent.defaultPrevented).toBe(false);
  });

  it.each([
    { description: "Space", eventInit: { key: " " } },
    { description: "Command+ArrowLeft", eventInit: { key: "ArrowLeft", metaKey: true } },
    { description: "Command+ArrowRight", eventInit: { key: "ArrowRight", metaKey: true } },
  ])("handles $description from range inputs", ({ eventInit }) => {
    const [calls, action] = counter();
    const input = document.body.appendChild(document.createElement("input"));
    input.type = "range";
    mountShortcuts({ togglePlayback: action, previousTrack: action, nextTrack: action }, true);

    const event = press(input, eventInit);

    expect(calls.count).toBe(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves Search to a focused handler that already took the chord", () => {
    const [calls, action] = counter();
    const list = document.body.appendChild(document.createElement("div"));
    const handledByList = (event: Event) => event.preventDefault();
    mountShortcuts({ search: action }, true);

    press(document.body, { key: "k", metaKey: true });
    list.addEventListener("keydown", handledByList);
    press(list, { key: "k", metaKey: true });

    expect(calls.count).toBe(1);
  });

  it("lets a focused button handle Space", () => {
    const [calls, action] = counter();
    const button = document.body.appendChild(document.createElement("button"));
    mountShortcuts({ togglePlayback: action });

    const event = press(button, { key: " " });

    expect(calls.count).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });

  it.each(["radio", "switch", "checkbox", "tab"])("lets a focused %s handle Space", (role) => {
    const [calls, action] = counter();
    const control = document.body.appendChild(document.createElement("span"));
    control.setAttribute("role", role);
    mountShortcuts({ togglePlayback: action });

    const event = press(control, { key: " " });

    expect(calls.count).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });

  it.each(["dialog", "alertdialog", "menu", "listbox"])(
    "yields to an open %s when the shortcut asks to",
    (role) => {
      const [calls, action] = counter();
      const overlay = document.body.appendChild(document.createElement("div"));
      overlay.setAttribute("role", role);
      const item = overlay.appendChild(document.createElement("div"));
      mountShortcuts({ newPlaylist: action }, true);

      const insideEvent = press(item, { key: "n", metaKey: true });
      const outsideEvent = press(document.body, { key: "n", metaKey: true });

      expect(calls.count).toBe(1);
      expect(insideEvent.defaultPrevented).toBe(false);
      expect(outsideEvent.defaultPrevented).toBe(true);
    },
  );

  it("ignores repeated events", () => {
    const [calls, action] = counter();
    mountShortcuts({ togglePlayback: action });

    const matchingEvent = press(document.body, { key: " " });
    const repeatedEvent = press(document.body, { key: " ", repeat: true });

    expect(calls.count).toBe(1);
    expect(matchingEvent.defaultPrevented).toBe(true);
    expect(repeatedEvent.defaultPrevented).toBe(false);
  });

  it("prevents native behavior before invoking an action", () => {
    const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: " " });
    let wasPreventedDuringAction = false;
    mountShortcuts({
      togglePlayback: () => {
        wasPreventedDuringAction = event.defaultPrevented;
      },
    });

    document.body.dispatchEvent(event);

    expect(wasPreventedDuringAction).toBe(true);
  });

  it("prevents native behavior when a matched action does nothing", () => {
    mountShortcuts({ nextTrack: () => undefined }, true);

    expect(press(document.body, { key: "ArrowRight", metaKey: true }).defaultPrevented).toBe(true);
  });

  it("leaves unmatched keys untouched", () => {
    const [calls, action] = counter();
    mountShortcuts({ togglePlayback: action });

    const matchingEvent = press(document.body, { key: " " });
    const unmatchedEvent = press(document.body, { key: "Enter" });

    expect(calls.count).toBe(1);
    expect(matchingEvent.defaultPrevented).toBe(true);
    expect(unmatchedEvent.defaultPrevented).toBe(false);
  });

  it("keeps one listener through Strict Mode and removes it on unmount", () => {
    const [calls, action] = counter();
    mountShortcuts({ togglePlayback: action });

    press(document.body, { key: " " });
    expect(calls.count).toBe(1);

    flushSync(() => root?.unmount());
    root = null;
    press(document.body, { key: " " });
    expect(calls.count).toBe(1);
  });
});

describe("aria-keyshortcuts", () => {
  it.each([
    ["play or pause", GLOBAL_SHORTCUTS.togglePlayback.chord, "Space", "Space"],
    ["toggle sidebar", GLOBAL_SHORTCUTS.toggleSidebar.chord, "Meta+B", "Control+B"],
    ["new playlist", GLOBAL_SHORTCUTS.newPlaylist.chord, "Meta+N", "Control+N"],
    ["delete playlist", DIALOG_CHORDS.confirmDelete, "Meta+Backspace", "Control+Backspace"],
  ] as const)("%s announces %s on macOS and %s elsewhere", (_, chord, mac, other) => {
    expect(ariaKeyShortcuts(chord, true)).toBe(mac);
    expect(ariaKeyShortcuts(chord, false)).toBe(other);
  });
});

function pressOf(chord: PlatformChord, isMac: boolean) {
  const { key, mod = false, shift = false, alt = false } = resolveChord(chord, isMac);

  return { altKey: alt, ctrlKey: mod && !isMac, key, metaKey: mod && isMac, shiftKey: shift };
}

function clashes(
  left: Record<string, PlatformChord>,
  right: Record<string, PlatformChord>,
  isMac: boolean,
) {
  return Object.entries(left).flatMap(([leftId, leftChord]) =>
    Object.entries(right)
      .filter(
        ([rightId, rightChord]) =>
          (left !== right || leftId !== rightId) &&
          matchesChord(leftChord, pressOf(rightChord, isMac), isMac),
      )
      .map(([rightId]) => `${leftId} = ${rightId}`),
  );
}

const globalChords = Object.fromEntries(
  Object.entries(GLOBAL_SHORTCUTS).map(([id, shortcut]) => [id, shortcut.chord]),
);

const globalChordsBeforeFocusedHandlers = Object.fromEntries(
  Object.entries(GLOBAL_SHORTCUTS)
    .filter(([, shortcut]) => !("yieldToHandled" in shortcut))
    .map(([id, shortcut]) => [id, shortcut.chord]),
);

const globalChordsInsideOverlays = Object.fromEntries(
  Object.entries(GLOBAL_SHORTCUTS)
    .filter(([, shortcut]) => !("yieldToOverlays" in shortcut))
    .map(([id, shortcut]) => [id, shortcut.chord]),
);

describe.each([
  { isMac: true, name: "macOS" },
  { isMac: false, name: "Windows and Linux" },
])("shortcut collisions on $name", ({ isMac }) => {
  it("gives every global shortcut its own chord", () => {
    expect(clashes(globalChords, globalChords, isMac)).toEqual([]);
  });

  it("keeps global shortcuts off the track list chords they would swallow", () => {
    const listChords = { ...SELECTION_CHORDS, selectAll: SELECT_ALL_CHORD };

    expect(clashes(globalChordsBeforeFocusedHandlers, listChords, isMac)).toEqual([]);
  });

  it("keeps dialog chords off global shortcuts that fire inside dialogs", () => {
    expect(clashes(DIALOG_CHORDS, globalChordsInsideOverlays, isMac)).toEqual([]);
  });
});

describe("shortcut list in Settings", () => {
  it("lists playback and library shortcuts under their sections in reading order", () => {
    expect(listShortcuts("Playback").map((shortcut) => shortcut.label)).toEqual([
      "Play or pause",
      "Next track",
      "Previous track",
      "Mute",
    ]);
    expect(listShortcuts("Library and window").map((shortcut) => shortcut.label)).toEqual([
      "Filter tracks",
      "Search",
      "New playlist",
      "Show or hide library",
      "Show or hide queue",
      "Back",
      "Forward",
      "Settings",
    ]);
  });
});
