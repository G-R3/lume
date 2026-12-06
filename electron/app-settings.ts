import { nativeTheme } from "electron";
import type { ThemePreference } from "@shared/ipc";
import { getDatabase } from "./database";
import { AppSettingsTable } from "./database/schema";

export function loadThemePreference(): ThemePreference {
  return (
    getDatabase().select({ theme: AppSettingsTable.theme }).from(AppSettingsTable).get()?.theme ??
    "system"
  );
}

export function saveThemePreference(theme: ThemePreference) {
  getDatabase()
    .insert(AppSettingsTable)
    .values({ id: 1, theme })
    .onConflictDoUpdate({ target: AppSettingsTable.id, set: { theme } })
    .run();
}

export function applyThemePreference(theme: ThemePreference) {
  nativeTheme.themeSource = theme;
}

export function windowBackgroundColor() {
  return nativeTheme.shouldUseDarkColors ? "#151517" : "#F0F0F4";
}
