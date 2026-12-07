import type { Locator, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie"];

function row(window: Page, grid: string, title: string) {
  return window.getByRole("grid", { name: grid }).getByRole("row", { name: new RegExp(title) });
}

async function isFocused(locator: Locator) {
  return (await locator.and(locator.page().locator(":focus")).count()) === 1;
}

function selectedText(filter: Locator) {
  type TextInput = { value: string; selectionStart: number | null; selectionEnd: number | null };

  return filter.evaluate((input: TextInput) =>
    input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
  );
}

it("focuses the filter with Command+F and leaves slash to the page", async () => {
  const window = await launchWithLibrary("lume-electron-filter-shortcut-", letters, {
    Mix: letters,
  });

  const filter = window.getByPlaceholder("Filter tracks");
  await row(window, "Tracks", "charlie").waitFor();

  expect(await filter.getAttribute("aria-keyshortcuts")).toMatch(/^(Meta|Control)\+F$/);
  expect(await filter.locator("..").locator("kbd").textContent()).toMatch(/^(F|Ctrl\+F)$/);

  await row(window, "Tracks", "bravo").click();
  await window.keyboard.press("/");
  expect(await isFocused(filter)).toBe(false);
  expect(await filter.inputValue()).toBe("");

  await window.keyboard.press("ControlOrMeta+f");
  expect(await isFocused(filter)).toBe(true);

  await window.keyboard.type("bra");
  await row(window, "Tracks", "alpha").waitFor({ state: "detached" });
  await window.keyboard.press("ControlOrMeta+f");
  expect(await selectedText(filter)).toBe("bra");

  await row(window, "Tracks", "bravo").click();
  await window.keyboard.press("ControlOrMeta+f");
  expect(await isFocused(filter)).toBe(true);
  expect(await selectedText(filter)).toBe("bra");

  await window.getByRole("link", { name: "Mix" }).click();
  await row(window, "Mix", "charlie").click();
  await window.keyboard.press("ControlOrMeta+f");
  expect(await isFocused(filter)).toBe(true);
});

it("leaves an open menu or dialog in place on Command+F", async () => {
  const window = await launchWithLibrary("lume-electron-filter-shortcut-overlay-", letters);
  const filter = window.getByPlaceholder("Filter tracks");

  await row(window, "Tracks", "bravo").click({ button: "right" });
  await window.getByRole("menu").waitFor();
  await window.keyboard.press("ControlOrMeta+f");
  expect(await window.getByRole("menu").isVisible()).toBe(true);
  expect(await isFocused(filter)).toBe(false);
  await window.keyboard.press("Escape");
  await window.getByRole("menu").waitFor({ state: "detached" });

  await window.keyboard.press("ControlOrMeta+Comma");
  const settings = window.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Shortcuts" }).click();
  await window.keyboard.press("ControlOrMeta+f");
  expect(await settings.isVisible()).toBe(true);
  expect(await isFocused(filter)).toBe(false);

  const filterRow = settings.getByText("Filter tracks").locator("..");
  expect(await filterRow.locator("dd").textContent()).toMatch(/^(Meta|Control)\+F/);
});
