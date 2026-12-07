import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

function heading(window: Page, name: string) {
  return window.getByRole("heading", { exact: true, level: 1, name });
}

async function expectMoves(window: Page, moves: { back: boolean; forward: boolean }) {
  await expect
    .poll(async () => ({
      back: await window.getByRole("button", { exact: true, name: "Back" }).isEnabled(),
      forward: await window.getByRole("button", { exact: true, name: "Forward" }).isEnabled(),
    }))
    .toEqual(moves);
}

it("moves back and forward through visited pages with the buttons and shortcuts", async () => {
  const window = await launchWithLibrary("lume-electron-back-forward-", ["alpha", "bravo"], {
    Mix: ["alpha"],
    Road: ["bravo"],
  });

  const back = window.getByRole("button", { exact: true, name: "Back" });
  const forward = window.getByRole("button", { exact: true, name: "Forward" });
  await heading(window, "Tracks").waitFor();
  await expectMoves(window, { back: false, forward: false });

  await window.getByRole("link", { name: /^Liked/ }).click();
  await heading(window, "Liked").waitFor();
  await window.getByRole("link", { name: "Mix" }).click();
  await heading(window, "Mix").waitFor();
  await expectMoves(window, { back: true, forward: false });

  await back.click();
  await heading(window, "Liked").waitFor();
  await expectMoves(window, { back: true, forward: true });
  await back.click();
  await heading(window, "Tracks").waitFor();
  await expectMoves(window, { back: false, forward: true });

  await forward.click();
  await heading(window, "Liked").waitFor();
  await expectMoves(window, { back: true, forward: true });

  await window.getByRole("link", { name: "Road" }).click();
  await heading(window, "Road").waitFor();
  await expectMoves(window, { back: true, forward: false });

  await window.keyboard.press("ControlOrMeta+BracketLeft");
  await heading(window, "Liked").waitFor();
  await window.keyboard.press("ControlOrMeta+BracketLeft");
  await heading(window, "Tracks").waitFor();
  await window.keyboard.press("ControlOrMeta+BracketLeft");
  await expectMoves(window, { back: false, forward: true });
  await heading(window, "Tracks").waitFor();

  await window.getByPlaceholder("Filter tracks").click();
  await window.keyboard.press("ControlOrMeta+BracketRight");
  await heading(window, "Liked").waitFor();
  await window.keyboard.press("ControlOrMeta+BracketRight");
  await heading(window, "Road").waitFor();
  await expectMoves(window, { back: true, forward: false });

  await window.keyboard.press("ControlOrMeta+Comma");
  const settings = window.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Shortcuts" }).click();

  const shortcutKeys = (label: string) =>
    settings.getByText(label, { exact: true }).locator("..").locator("dd").textContent();

  expect(await shortcutKeys("Back")).toMatch(/^(Meta|Control)\+\[/);
  expect(await shortcutKeys("Forward")).toMatch(/^(Meta|Control)\+\]/);

  await window.keyboard.press("ControlOrMeta+BracketLeft");
  expect(await settings.isVisible()).toBe(true);
  await window.keyboard.press("Escape");
  await settings.waitFor({ state: "detached" });
  await heading(window, "Road").waitFor();
  await expectMoves(window, { back: true, forward: false });
});

it("replaces a deleted playlist's page with Tracks instead of adding a page", async () => {
  const window = await launchWithLibrary("lume-electron-back-deleted-", ["alpha"], {
    Mix: ["alpha"],
  });

  await heading(window, "Tracks").waitFor();
  await window.getByRole("link", { name: /^Liked/ }).click();
  await heading(window, "Liked").waitFor();
  await window.getByRole("link", { name: "Mix" }).click();
  await heading(window, "Mix").waitFor();

  await window.getByRole("link", { name: "Mix" }).click({ button: "right" });
  await window.getByRole("menuitem", { name: "Delete playlist" }).click();
  await window
    .getByRole("alertdialog")
    .getByRole("button", { exact: true, name: "Delete" })
    .click();
  await heading(window, "Tracks").waitFor();
  await expectMoves(window, { back: true, forward: false });

  await window.getByRole("button", { exact: true, name: "Back" }).click();
  await heading(window, "Liked").waitFor();
  await expectMoves(window, { back: true, forward: true });
});
