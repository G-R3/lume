import { type RouterHistory, useRouter } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";

type HistoryMoves = { readonly canGoBack: boolean; readonly canGoForward: boolean };

type HistoryMovesStore = {
  readonly getMoves: () => HistoryMoves;
  readonly subscribe: (listener: () => void) => () => void;
};

export function trackHistoryMoves(history: RouterHistory): HistoryMovesStore {
  let newestIndex = history.location.state.__TSR_index;
  let moves = movesAt(newestIndex, newestIndex);
  const listeners = new Set<() => void>();

  history.subscribe(({ action, location }) => {
    const index = location.state.__TSR_index;

    if (action.type === "PUSH") newestIndex = index;

    moves = movesAt(index, newestIndex);

    for (const listener of listeners) listener();
  });

  return {
    getMoves: () => moves,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
}

function movesAt(index: number, newestIndex: number): HistoryMoves {
  return { canGoBack: index > 0, canGoForward: index < newestIndex };
}

const storeByHistory = new WeakMap<RouterHistory, HistoryMovesStore>();

function historyMovesStore(history: RouterHistory) {
  let store = storeByHistory.get(history);

  if (!store) {
    store = trackHistoryMoves(history);
    storeByHistory.set(history, store);
  }

  return store;
}

export function useNavigationHistory() {
  const { history } = useRouter();
  const store = historyMovesStore(history);
  const { canGoBack, canGoForward } = useSyncExternalStore(store.subscribe, store.getMoves);

  return {
    canGoBack,
    canGoForward,
    goBack: () => {
      if (canGoBack) history.back();
    },
    goForward: () => {
      if (canGoForward) history.forward();
    },
  };
}
