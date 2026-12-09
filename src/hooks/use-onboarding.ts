import { createContext, useCallback, useContext, useMemo, useReducer } from "react";
import type { LibraryEmpty } from "@/lib/source-presentation";

export type LibraryStage =
  | { kind: "first-run" }
  | { kind: "empty"; empty: LibraryEmpty }
  | { kind: "library" };

export type Onboarding =
  | { phase: "none" }
  | { phase: "first-run"; screen: LibraryEmpty }
  | { phase: "waiting-for-list"; screen: LibraryEmpty }
  | { phase: "revealing"; list: HTMLElement; screen: LibraryEmpty }
  | { phase: "fading-out"; screen: LibraryEmpty };

export type OnboardingEvent =
  | { type: "library-shown"; stage: LibraryStage | undefined; onTracksRoute: boolean }
  | { type: "list-ready"; list: HTMLElement | null }
  | { type: "reveal-ended" };

const NONE = { phase: "none" } as const;

const CHOOSE_FOLDER_FIRST_RUN = { phase: "first-run", screen: { kind: "choose-folder" } } as const;

function isSameScreen(left: LibraryEmpty, right: LibraryEmpty) {
  const folderName = (screen: LibraryEmpty) =>
    screen.kind === "choose-folder" ? null : screen.folderName;

  return left.kind === right.kind && folderName(left) === folderName(right);
}

export function stepOnboarding(state: Onboarding, event: OnboardingEvent): Onboarding {
  switch (event.type) {
    case "library-shown": {
      const { stage } = event;

      if (stage === undefined) return state;

      if (stage.kind === "first-run") {
        return state.phase === "first-run" && state.screen.kind === "choose-folder"
          ? state
          : CHOOSE_FOLDER_FIRST_RUN;
      }

      if (state.phase === "none") return state;

      if (stage.kind === "empty") {
        if (state.phase !== "first-run" || isSameScreen(state.screen, stage.empty)) return state;

        return { phase: "first-run", screen: stage.empty };
      }

      if (state.phase === "first-run") {
        return {
          phase: event.onTracksRoute ? "waiting-for-list" : "fading-out",
          screen: state.screen,
        };
      }

      if (state.phase === "waiting-for-list" && !event.onTracksRoute) {
        return { phase: "fading-out", screen: state.screen };
      }

      return state;
    }

    case "list-ready":
      if (state.phase !== "waiting-for-list") return state;

      return event.list
        ? { list: event.list, phase: "revealing", screen: state.screen }
        : { phase: "fading-out", screen: state.screen };
    case "reveal-ended":
      return state.phase === "revealing" || state.phase === "fading-out" ? NONE : state;
  }
}

export function useOnboarding(stage: LibraryStage | undefined, onTracksRoute: boolean) {
  const [onboarding, dispatch] = useReducer(stepOnboarding, NONE);
  const shown = { type: "library-shown", stage, onTracksRoute } as const;

  if (stepOnboarding(onboarding, shown) !== onboarding) dispatch(shown);

  const onListReady = useCallback(
    (list: HTMLElement | null) => dispatch({ type: "list-ready", list }),
    [],
  );

  const onRevealEnd = useCallback(() => dispatch({ type: "reveal-ended" }), []);
  const isRevealing = onboarding.phase === "revealing";
  const reveal = useMemo(() => ({ isRevealing, onListReady }), [isRevealing, onListReady]);

  return { onboarding, onRevealEnd, reveal };
}

export const LibraryRevealContext = createContext<{
  isRevealing: boolean;
  onListReady: (list: HTMLElement | null) => void;
} | null>(null);

export function useLibraryReveal() {
  const context = useContext(LibraryRevealContext);

  if (!context) throw new Error("useLibraryReveal must be used within LibraryRevealContext");

  return context;
}
