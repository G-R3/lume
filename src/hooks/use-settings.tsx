import { createContext, type ReactNode, useContext, useState } from "react";
import { SettingsDialog, type SettingsSection } from "@/pages/settings/settings-dialog";

type OpenSettings = (section: SettingsSection) => void;

const SettingsContext = createContext<OpenSettings | null>(null);

export function useOpenSettings() {
  const open = useContext(SettingsContext);

  if (!open) throw new Error("useOpenSettings must be used within SettingsProvider");

  return open;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<{ open: boolean; section: SettingsSection }>({
    open: false,
    section: "folders",
  });

  const openSettings: OpenSettings = (section) => setSettings({ open: true, section });

  return (
    <SettingsContext.Provider value={openSettings}>
      {children}
      <SettingsDialog
        onOpenChange={(open) => setSettings((current) => ({ ...current, open }))}
        onSectionChange={(section) => setSettings((current) => ({ ...current, section }))}
        open={settings.open}
        section={settings.section}
      />
    </SettingsContext.Provider>
  );
}
