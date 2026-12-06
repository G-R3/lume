import { describe, expect, it } from "vite-plus/test";
import { playlistCover } from "./playlist-cover";

describe("playlistCover", () => {
  it("is a placeholder when no track has artwork", () => {
    expect(playlistCover([])).toEqual({ kind: "placeholder" });
    expect(playlistCover([null, null])).toEqual({ kind: "placeholder" });
  });

  it.each([
    { artworkUrls: ["a"], tiles: ["a"] },
    { artworkUrls: ["a", "b"], tiles: ["a", "b"] },
    { artworkUrls: ["a", "b", "c"], tiles: ["a", "b", "c"] },
    { artworkUrls: ["a", "b", "c", "d"], tiles: ["a", "b", "c", "d"] },
  ])("tiles $tiles.length distinct artworks", ({ artworkUrls, tiles }) => {
    expect(playlistCover(artworkUrls)).toEqual({ kind: "mosaic", artworkUrls: tiles });
  });

  it("takes the first four distinct artworks in playlist order", () => {
    expect(playlistCover(["d", null, "a", "d", "c", "a", "b", "e"])).toEqual({
      kind: "mosaic",
      artworkUrls: ["d", "a", "c", "b"],
    });
  });

  it("shows one artwork when every track shares it", () => {
    expect(playlistCover(["a", "a", null, "a"])).toEqual({ kind: "mosaic", artworkUrls: ["a"] });
  });
});
