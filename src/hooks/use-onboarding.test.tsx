// @vitest-environment happy-dom

import { act, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished } from "vite-plus/test";
import type { LibraryEmpty } from "@/lib/source-presentation";
import {
  type LibraryStage,
  type Onboarding,
  type OnboardingEvent,
  stepOnboarding,
  useOnboarding,
} from "./use-onboarding";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const table = document.createElement("table");

const otherTable = document.createElement("table");

const chooseFolder = { kind: "choose-folder" } as const;

const scanningMusic = { folderName: "music", kind: "scanning" } as const;

const quiet = { folderName: "quiet", kind: "no-audio" } as const;

const firstRun = { kind: "first-run" } as const;

const library = { kind: "library" } as const;

const empty = (screen: LibraryEmpty) => ({ empty: screen, kind: "empty" }) as const;

const shown = (stage: LibraryStage | undefined, onTracksRoute = true) =>
  ({ type: "library-shown", stage, onTracksRoute }) as const;

const ready = (list: HTMLElement | null) => ({ type: "list-ready", list }) as const;

function run(events: OnboardingEvent[], state: Onboarding = { phase: "none" }) {
  return events.reduce(stepOnboarding, state);
}

it("reveals the tracks list once the first folder turns first run into a library", () => {
  expect(run([shown(firstRun), shown(library), ready(table)])).toEqual({
    list: table,
    phase: "revealing",
    screen: chooseFolder,
  });
  expect(run([shown(firstRun), shown(library), ready(table), { type: "reveal-ended" }])).toEqual({
    phase: "none",
  });
});

it("shows the first folder's scan on first run until its tracks arrive", () => {
  expect(run([shown(firstRun), shown(empty(scanningMusic))])).toEqual({
    phase: "first-run",
    screen: scanningMusic,
  });
  expect(run([shown(firstRun), shown(empty(scanningMusic)), shown(library), ready(table)])).toEqual(
    { list: table, phase: "revealing", screen: scanningMusic },
  );
});

it("stays on first run when the first folder has no audio, until another folder brings tracks", () => {
  const noAudio = run([shown(firstRun), shown(empty(scanningMusic)), shown(empty(quiet))]);

  expect(noAudio).toEqual({ phase: "first-run", screen: quiet });
  expect(stepOnboarding(noAudio, shown(empty(quiet)))).toBe(noAudio);
  expect(run([shown(empty(scanningMusic)), shown(library), ready(table)], noAudio)).toEqual({
    list: table,
    phase: "revealing",
    screen: scanningMusic,
  });
});

it("never shows first run for an open library that is empty or scanning", () => {
  expect(run([shown(undefined), shown(empty(scanningMusic)), shown(empty(quiet))])).toEqual({
    phase: "none",
  });
  expect(run([shown(library), shown(empty(chooseFolder)), shown(library)])).toEqual({
    phase: "none",
  });
});

it("stays on first run through cancels, errors and loading", () => {
  expect(run([shown(firstRun), shown(firstRun), shown(undefined), shown(firstRun)])).toEqual({
    phase: "first-run",
    screen: chooseFolder,
  });
});

it("never reveals a library that was open at launch", () => {
  expect(run([shown(undefined), shown(library), ready(table), { type: "reveal-ended" }])).toEqual({
    phase: "none",
  });
});

it("fades first run out when the library arrives away from the tracks page", () => {
  const fade = { phase: "fading-out", screen: chooseFolder };

  expect(run([shown(firstRun), shown(library, false)])).toEqual(fade);
  expect(run([shown(firstRun), shown(library), shown(library, false)])).toEqual(fade);
});

it("fades first run out when the tracks page has no list to reveal", () => {
  expect(run([shown(firstRun), shown(library), ready(null)])).toEqual({
    phase: "fading-out",
    screen: chooseFolder,
  });
  expect(run([shown(firstRun), shown(library), ready(null), { type: "reveal-ended" }])).toEqual({
    phase: "none",
  });
});

it("keeps a running reveal when readiness, the route or an empty library is reported again", () => {
  const revealing = run([shown(firstRun), shown(library), ready(table)]);

  for (const event of [
    ready(otherTable),
    ready(null),
    shown(library, false),
    shown(empty(quiet)),
  ]) {
    expect(stepOnboarding(revealing, event)).toBe(revealing);
  }
});

it("ignores readiness and reveal ends outside a reveal", () => {
  for (const state of [run([]), run([shown(firstRun)]), run([shown(firstRun), shown(library)])]) {
    expect(stepOnboarding(state, { type: "reveal-ended" })).toBe(state);
  }

  expect(stepOnboarding(run([]), ready(table))).toEqual({ phase: "none" });
  expect(stepOnboarding(run([shown(firstRun)]), ready(table))).toEqual({
    phase: "first-run",
    screen: chooseFolder,
  });
});

it("accepts readiness that the library page reports in the commit that first shows it", () => {
  const phases: Onboarding["phase"][] = [];
  const root = createRoot(document.createElement("div"));
  onTestFinished(() => act(() => root.unmount()));

  function EmptyTracksPage({ onListReady }: { onListReady: (list: HTMLElement | null) => void }) {
    useLayoutEffect(() => onListReady(null), [onListReady]);

    return null;
  }

  function App({ stage }: { stage: LibraryStage }) {
    const { onboarding, reveal } = useOnboarding(stage, true);
    phases.push(onboarding.phase);

    return stage.kind === "library" && <EmptyTracksPage onListReady={reveal.onListReady} />;
  }

  act(() => root.render(<App stage={firstRun} />));
  act(() => root.render(<App stage={library} />));

  expect(phases.at(-1)).toBe("fading-out");
});
