import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie"];

function row(window: Page, grid: string, title: string) {
  return window.getByRole("grid", { name: grid }).getByRole("row", { name: new RegExp(title) });
}

function likedLink(window: Page) {
  return window.getByRole("link", { name: /^Liked/ });
}

async function like(window: Page, title: string) {
  await row(window, "Tracks", title).hover();
  await window.getByRole("button", { name: `Like ${title}` }).click();
  await window.getByRole("button", { name: `Unlike ${title}` }).waitFor();
}

it("shows how to like tracks when nothing is liked", async () => {
  const window = await launchWithLibrary("lume-electron-liked-empty-", letters);
  await row(window, "Tracks", "alpha").waitFor();

  expect(await likedLink(window).textContent()).toBe("Liked");
  await likedLink(window).click();

  await window.getByRole("heading", { name: "No liked tracks yet" }).waitFor();
  expect(await window.getByText(/Click the heart on any track, or press/).textContent()).toMatch(
    /^Click the heart on any track, or press (Meta|Control)\+L(L|Ctrl\+L)\.$/,
  );
  expect(await window.getByPlaceholder("Filter tracks").count()).toBe(0);

  await window.getByRole("link", { name: "Browse tracks" }).click();
  await row(window, "Tracks", "alpha").waitFor();
});

it("lists liked tracks, plays them as a source and drops a track when it is unliked", async () => {
  const window = await launchWithLibrary("lume-electron-liked-", letters);
  await row(window, "Tracks", "alpha").waitFor();

  await like(window, "charlie");
  await like(window, "alpha");
  await expect.poll(() => likedLink(window).textContent()).toBe("Liked2");

  await likedLink(window).click();
  const liked = window.getByRole("grid", { name: "Liked" });
  await row(window, "Liked", "alpha").waitFor();
  expect(await liked.getByRole("row").allTextContents()).toEqual([
    expect.stringContaining("#"),
    expect.stringContaining("charlie"),
    expect.stringContaining("alpha"),
  ]);

  await row(window, "Liked", "charlie").dblclick();
  await window.getByRole("button", { name: "Pause" }).waitFor();
  await window.getByRole("button", { name: "Open right sidebar" }).click();
  const queue = window.getByRole("complementary", { name: "Right sidebar" });
  await queue.getByRole("heading", { name: "Next from Liked" }).waitFor();
  await queue.getByRole("button", { name: "Play alpha now" }).waitFor();
  expect(await row(window, "Liked", "charlie").getAttribute("aria-current")).toBe("true");

  await window.getByRole("link", { name: /^Tracks/ }).click();
  await row(window, "Tracks", "charlie").waitFor();
  expect(await row(window, "Tracks", "charlie").getAttribute("aria-current")).toBeNull();
  await likedLink(window).click();

  await window.getByPlaceholder("Filter tracks").fill("alp");
  await row(window, "Liked", "charlie").waitFor({ state: "detached" });
  await window.getByText("1 of 2 tracks", { exact: true }).waitFor();
  await window.getByPlaceholder("Filter tracks").fill("");
  await row(window, "Liked", "charlie").waitFor();

  await row(window, "Liked", "alpha").hover();
  await window.getByRole("button", { name: "Unlike alpha" }).click();
  await row(window, "Liked", "alpha").waitFor({ state: "detached" });
  await expect.poll(() => likedLink(window).textContent()).toBe("Liked1");
  await queue.getByRole("button", { name: "Play alpha now" }).waitFor({ state: "detached" });

  await row(window, "Liked", "charlie").click({ button: "right" });
  expect(await window.getByRole("menuitem", { name: /^Remove/ }).count()).toBe(0);
});
