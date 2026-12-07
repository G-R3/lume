import { createMemoryHistory } from "@tanstack/react-router";
import { expect, it } from "vite-plus/test";
import { trackHistoryMoves } from "./navigation-history";

function startAt(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });

  return { history, moves: trackHistoryMoves(history) };
}

it("has nowhere to go from the first page", () => {
  const { moves } = startAt("/");

  expect(moves.getMoves()).toEqual({ canGoBack: false, canGoForward: false });
});

it("goes back to visited pages and forward again to the newest one", () => {
  const { history, moves } = startAt("/");
  history.push("/liked");
  history.push("/playlists/1");
  expect(moves.getMoves()).toEqual({ canGoBack: true, canGoForward: false });

  history.back();
  expect(moves.getMoves()).toEqual({ canGoBack: true, canGoForward: true });

  history.back();
  expect(moves.getMoves()).toEqual({ canGoBack: false, canGoForward: true });

  history.forward();
  history.forward();
  expect(moves.getMoves()).toEqual({ canGoBack: true, canGoForward: false });
});

it("drops the forward pages when a new page opens after going back", () => {
  const { history, moves } = startAt("/");
  history.push("/liked");
  history.push("/playlists/1");
  history.go(-2);
  expect(moves.getMoves()).toEqual({ canGoBack: false, canGoForward: true });

  history.push("/playlists/2");
  expect(moves.getMoves()).toEqual({ canGoBack: true, canGoForward: false });
});

it("keeps the forward pages when the current page is replaced", () => {
  const { history, moves } = startAt("/");
  history.push("/playlists/1");
  history.back();

  history.replace("/liked");
  expect(moves.getMoves()).toEqual({ canGoBack: false, canGoForward: true });
});

it("tells subscribers when the moves change", () => {
  const { history, moves } = startAt("/");
  let changes = 0;
  const unsubscribe = moves.subscribe(() => changes++);

  history.push("/liked");
  unsubscribe();
  history.back();

  expect(changes).toBe(1);
});
