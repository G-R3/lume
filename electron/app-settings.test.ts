import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { ThemePreferenceSchema } from "@shared/schemas";
import { openTestDatabase } from "../tests/helpers/database";
import { createTemporaryFolder } from "../tests/helpers/temp-folder";
import { loadThemePreference, saveThemePreference } from "./app-settings";
import { closeDatabase } from "./database";

describe("theme preference", () => {
  it("follows the system until a preference is saved", async () => {
    await openTestDatabase();

    expect(loadThemePreference()).toBe("system");
  });

  it("keeps the latest saved preference across restarts", async () => {
    const databasePath = join(await createTemporaryFolder("lume-app-settings-"), "library.sqlite");

    for (const theme of ["dark", "light", "system"] as const) {
      await openTestDatabase(databasePath);
      saveThemePreference(theme);
      closeDatabase();

      await openTestDatabase(databasePath);
      expect(loadThemePreference()).toBe(theme);
      closeDatabase();
    }
  });

  it("refuses to store a theme outside system, light and dark", async () => {
    const database = await openTestDatabase();

    expect(() =>
      database.$client.exec("INSERT INTO app_settings (id, theme) VALUES (1, 'sepia')"),
    ).toThrow("app_settings_theme_check");
  });

  it.each(["system", "light", "dark"])("accepts %j from the renderer", (input) => {
    expect(ThemePreferenceSchema.safeParse(input).success).toBe(true);
  });

  it.each(["sepia", "Dark", "", null, undefined, 1, { theme: "dark" }])(
    "rejects %j from the renderer",
    (input) => {
      expect(ThemePreferenceSchema.safeParse(input).success).toBe(false);
    },
  );
});
