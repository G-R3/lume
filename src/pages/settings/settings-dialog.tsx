import { FolderSimpleIcon, KeyboardIcon, PaintBrushBroadIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
      <DialogContent className="top-[clamp(40px,calc(50%-260px),132px)] h-130 max-h-[calc(100%-80px)] w-180 max-w-[calc(100%-80px)]">
        <Tabs
          className="flex min-h-0 flex-1"
          onValueChange={(value) => {
            if (isSettingsSection(value)) onSectionChange(value);
          }}
          orientation="vertical"
          value={section}
        >
          <div className="flex w-46 shrink-0 flex-col gap-0.5 bg-raised-hover px-2.5 py-4 shadow-[inset_-0.5px_0_0_var(--color-border-separator)]">
            <DialogTitle className="px-2.5 pt-1 pb-3 text-body font-semibold">Settings</DialogTitle>
            <TabsList className="flex-col gap-0.5">
              {SECTIONS.map(({ Icon, id, label }) => (
                <TabsTrigger
                  className="group/tab h-7.5 shrink-0 gap-2 rounded-md px-2.5 text-body font-normal"
                  key={id}
                  value={id}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {SECTIONS.map(({ Content, id, label }) => (
            <TabsContent className="flex min-w-0 flex-1 flex-col outline-none" key={id} value={id}>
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
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
