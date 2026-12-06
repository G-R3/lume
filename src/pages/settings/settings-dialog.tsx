import { Tabs } from "@base-ui/react/tabs";
import { FolderSimpleIcon, KeyboardIcon, PaintBrushBroadIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AppearanceSettings } from "@/pages/settings/appearance";
import { FolderSettings } from "@/pages/settings/folders";
import { ShortcutSettings } from "@/pages/settings/shortcuts";

const SECTIONS = [
  { Content: FolderSettings, Icon: FolderSimpleIcon, id: "folders", label: "Folders" },
  { Content: AppearanceSettings, Icon: PaintBrushBroadIcon, id: "appearance", label: "Appearance" },
  { Content: ShortcutSettings, Icon: KeyboardIcon, id: "shortcuts", label: "Shortcuts" },
] as const;

export type SettingsSection = (typeof SECTIONS)[number]["id"];

function isSettingsSection(value: unknown): value is SettingsSection {
  return SECTIONS.some((section) => section.id === value);
}

export function SettingsDialog({
  onOpenChange,
  onSectionChange,
  open,
  section,
}: {
  onOpenChange: (open: boolean) => void;
  onSectionChange: (section: SettingsSection) => void;
  open: boolean;
  section: SettingsSection;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="top-[clamp(40px,calc(50%-260px),132px)] h-130 max-h-[calc(100%-80px)] w-180 max-w-[calc(100%-80px)] translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay">
        <Tabs.Root
          className="flex min-h-0 flex-1"
          onValueChange={(value) => {
            if (isSettingsSection(value)) onSectionChange(value);
          }}
          orientation="vertical"
          value={section}
        >
          <div className="flex w-46 shrink-0 flex-col gap-0.5 bg-raised-hover px-2.5 py-4 shadow-[inset_-0.5px_0_0_var(--color-border-separator)]">
            <DialogTitle className="px-2.5 pt-1 pb-3 text-body font-semibold">Settings</DialogTitle>
            <Tabs.List className="flex flex-col gap-0.5">
              {SECTIONS.map(({ Icon, id, label }) => (
                <Tabs.Tab
                  className="group/tab flex h-7.5 shrink-0 cursor-pointer items-center gap-2 rounded-md px-2.5 text-body text-secondary hover:text-primary data-active:bg-control data-active:text-primary"
                  key={id}
                  value={id}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </div>
          {SECTIONS.map(({ Content, id, label }) => (
            <Tabs.Panel className="flex min-w-0 flex-1 flex-col outline-none" key={id} value={id}>
              <div className="flex h-14 shrink-0 items-center gap-3 pr-3.5 pl-7">
                <h3 className="flex-1 text-heading font-semibold tracking-[-0.01em]">{label}</h3>
                <DialogClose
                  render={
                    <Button aria-label="Close" size="icon-compact" variant="ghost">
                      <XIcon className="size-3" weight="bold" />
                    </Button>
                  }
                />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pr-4.5 pb-7 pl-7 scroll-area-scrollbar [scrollbar-gutter:stable]">
                <Content />
              </div>
            </Tabs.Panel>
          ))}
        </Tabs.Root>
      </DialogContent>
    </Dialog>
  );
}
