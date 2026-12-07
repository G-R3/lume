import { describe, expect, it } from "vite-plus/test";
import { playlistCover } from "./playlist-cover";

describe("playlistCover", () => {
  it("is a placeholder when no track has artwork", () => {
    expect(playlistCover(null, [])).toEqual({ kind: "placeholder" });
    expect(playlistCover(null, [null, null])).toEqual({ kind: "placeholder" });
  });

  it.each([
    { artworkUrls: ["a"], tiles: ["a"] },
    { artworkUrls: ["a", "b"], tiles: ["a", "b"] },
    { artworkUrls: ["a", "b", "c"], tiles: ["a", "b", "c"] },
    { artworkUrls: ["a", "b", "c", "d"], tiles: ["a", "b", "c", "d"] },
  ])("tiles $tiles.length distinct artworks", ({ artworkUrls, tiles }) => {
    expect(playlistCover(null, artworkUrls)).toEqual({ kind: "mosaic", artworkUrls: tiles });
  });

  it("takes the first four distinct artworks in playlist order", () => {
    expect(playlistCover(null, ["d", null, "a", "d", "c", "a", "b", "e"])).toEqual({
      kind: "mosaic",
      artworkUrls: ["d", "a", "c", "b"],
    });
  });

  it("shows one artwork when every track shares it", () => {
    expect(playlistCover(null, ["a", "a", null, "a"])).toEqual({
      kind: "mosaic",
      artworkUrls: ["a"],
    });
  });

  it("shows the playlist's own image over its tracks' artwork", () => {
    expect(playlistCover("own", ["a", "b"])).toEqual({ kind: "image", imageUrl: "own" });
    expect(playlistCover("own", [])).toEqual({ kind: "image", imageUrl: "own" });
  });
});
