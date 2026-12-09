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

  return playlists
    .flatMap((playlist) => {
      const match = findBestMatch(playlist.title, normalizedQuery);

      return match ? [{ playlist, rank: match.rank, title: match.title }] : [];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ playlist, title }) => ({ playlist, title }));
}

export function matchesTitle(title: string, query: string) {
  const normalizedQuery = normalizeTitleForMatch(query.trim());

  return !normalizedQuery || normalizeTitleForMatch(title).includes(normalizedQuery);
}

const MATCH_RANK = { titleStart: 0, wordStart: 1, insideWord: 2 } as const;

function findBestMatch(
  title: string,
  normalizedQuery: string,
): { rank: number; title: PlaylistMatch["title"] } | null {
  const characters = Array.from(title.normalize("NFC"));
  const characterIndexAt: number[] = [];
  let normalizedTitle = "";

  characters.forEach((character, index) => {
    const normalized = normalizeTitleForMatch(character);

    normalizedTitle += normalized;

    for (let unit = 0; unit < normalized.length; unit++) characterIndexAt.push(index);
  });

  let best: { rank: number; start: number } | null = null;

  for (
    let start = normalizedTitle.indexOf(normalizedQuery);
    start !== -1 && best?.rank !== MATCH_RANK.titleStart;
    start = normalizedTitle.indexOf(normalizedQuery, start + 1)
  ) {
    const first = characterIndexAt[start];

    const rank: number =
      first === 0
        ? MATCH_RANK.titleStart
        : /[\p{L}\p{N}]/u.test(characters[first - 1])
          ? MATCH_RANK.insideWord
          : MATCH_RANK.wordStart;

    if (!best || rank < best.rank) best = { rank, start };
  }

  if (!best) return null;

  const first = characterIndexAt[best.start];
  const last = characterIndexAt[best.start + normalizedQuery.length - 1];

  return {
    rank: best.rank,
    title: [
      characters.slice(0, first).join(""),
      characters.slice(first, last + 1).join(""),
      characters.slice(last + 1).join(""),
    ],
  };
}

function normalizeTitleForMatch(text: string) {
  return normalizeSearchText(text).replaceAll("ς", "σ");
}
