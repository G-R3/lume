import type { PlaylistSummary } from "@shared/library";
import { normalizeSearchText } from "./track-filter";

export type PlaylistMatch = {
  readonly playlist: PlaylistSummary;
  readonly title: readonly [before: string, matched: string, after: string];
};

export function filterPlaylists(
  playlists: readonly PlaylistSummary[],
  query: string,
): PlaylistMatch[] {
  const normalizedQuery = normalizeTitleForMatch(query.trim());

  if (!normalizedQuery)
    return playlists.map((playlist) => ({ playlist, title: [playlist.title, "", ""] }));

  return playlists.flatMap((playlist) => {
    const title = splitAtMatch(playlist.title, normalizedQuery);

    return title ? [{ playlist, title }] : [];
  });
}

export function matchesTitle(title: string, query: string) {
  const normalizedQuery = normalizeTitleForMatch(query.trim());

  return !normalizedQuery || normalizeTitleForMatch(title).includes(normalizedQuery);
}

function splitAtMatch(title: string, normalizedQuery: string): PlaylistMatch["title"] | null {
  const characters = Array.from(title.normalize("NFC"));
  const characterIndexAt: number[] = [];
  let normalizedTitle = "";

  characters.forEach((character, index) => {
    const normalized = normalizeTitleForMatch(character);

    normalizedTitle += normalized;

    for (let unit = 0; unit < normalized.length; unit++) characterIndexAt.push(index);
  });

  const start = normalizedTitle.indexOf(normalizedQuery);

  if (start === -1) return null;

  const first = characterIndexAt[start];
  const last = characterIndexAt[start + normalizedQuery.length - 1];

  return [
    characters.slice(0, first).join(""),
    characters.slice(first, last + 1).join(""),
    characters.slice(last + 1).join(""),
  ];
}

function normalizeTitleForMatch(text: string) {
  return normalizeSearchText(text).replaceAll("ς", "σ");
}
