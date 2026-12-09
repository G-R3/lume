import { describe, expect, it } from "vite-plus/test";
import type { PlaylistSummary } from "@shared/library";
import { filterPlaylists } from "./playlist-filter";

function playlists(...titles: string[]): PlaylistSummary[] {
  return titles.map((title, index) => ({
    description: null,
    id: index + 1,
    imageUrl: null,
    title,
    trackCount: 0,
  }));
}

function titlesOf(query: string, ...titles: string[]) {
  return filterPlaylists(playlists(...titles), query).map((match) => match.title);
}

describe("filterPlaylists", () => {
  it("keeps every playlist in order, with nothing marked, for a blank query", () => {
    expect(titlesOf("  ", "Night Drive", "Sunday Morning")).toEqual([
      ["Night Drive", "", ""],
      ["Sunday Morning", "", ""],
    ]);
  });

  it("matches anywhere in the title regardless of case, and marks the matched text", () => {
    expect(titlesOf("SU", "Night Drive", "Sunday Morning", "Summer ’83", "Pursuit")).toEqual([
      ["", "Su", "nday Morning"],
      ["", "Su", "mmer ’83"],
      ["Pur", "su", "it"],
    ]);
  });

  it("lists titles that start with the query first, then word starts, then the rest", () => {
    expect(titlesOf("su", "Kadomatsu", "Night Sun", "Sunday Morning", "Pursuit Super")).toEqual([
      ["", "Su", "nday Morning"],
      ["Night ", "Su", "n"],
      ["Pursuit ", "Su", "per"],
      ["Kadomat", "su", ""],
    ]);
  });

  it("ignores surrounding whitespace in the query", () => {
    expect(titlesOf("  drive ", "Night Drive")).toEqual([["Night ", "Drive", ""]]);
  });

  it("ignores accents the way the track filter does", () => {
    expect(titlesOf("cafe", "Café del Mar")).toEqual([["", "Café", " del Mar"]]);
    expect(titlesOf("café", "Cafe del Mar")).toEqual([["", "Cafe", " del Mar"]]);
  });

  it("marks whole characters when the title is stored decomposed", () => {
    expect(titlesOf("e", "Café")).toEqual([["Caf", "é", ""]]);
  });

  it("keeps kana voicing marks significant", () => {
    expect(titlesOf("が", "かがみ", "かかし")).toEqual([["か", "が", "み"]]);
  });

  it("matches titles in any script", () => {
    expect(titlesOf("角松", "角松敏生 Essentials", "Night Drive")).toEqual([
      ["", "角松", "敏生 Essentials"],
    ]);
  });

  it("finds a Greek title typed in capitals, whatever sigma ends it", () => {
    expect(titlesOf("ΚΟΣΜΟΣ", "ΚΟΣΜΟΣ")).toEqual([["", "ΚΟΣΜΟΣ", ""]]);
    expect(titlesOf("κοσμος", "Κόσμος μου")).toEqual([["", "Κόσμος", " μου"]]);
  });

  it("drops playlists that do not contain the query", () => {
    expect(titlesOf("jazz", "Night Drive", "Sunday Morning")).toEqual([]);
  });
});
