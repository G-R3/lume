export type PlaylistCover =
  | { kind: "placeholder" }
  | { kind: "image"; imageUrl: string }
  | { kind: "mosaic"; artworkUrls: readonly [string, ...string[]] };

const MOSAIC_TILES = 4;

export function playlistCover(
  imageUrl: string | null,
  artworkUrls: Iterable<string | null>,
): PlaylistCover {
  if (imageUrl !== null) return { kind: "image", imageUrl };

  const distinct = new Set<string>();

  for (const artworkUrl of artworkUrls) {
    if (artworkUrl === null) continue;

    distinct.add(artworkUrl);

    if (distinct.size === MOSAIC_TILES) break;
  }

  const [first, ...rest] = distinct;

  return first === undefined
    ? { kind: "placeholder" }
    : { kind: "mosaic", artworkUrls: [first, ...rest] };
}
