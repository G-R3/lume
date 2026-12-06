import { SidebarSimpleIcon } from "@phosphor-icons/react";
import { Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppKeyboardShortcuts } from "@/components/app-keyboard-shortcuts";
import { AudioPlayerControls } from "@/components/audio-player-controls";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { PlaybackNotices } from "@/pages/layout/playback-notices";
import { AppSidebar } from "@/pages/layout/sidebar";
import { QueueSidebar } from "@/pages/layout/queue-sidebar";
import { Button } from "@/components/ui/button";
import {
  SidebarInset,
  SidebarProvider,
  type SidebarStyle,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { usePlayback } from "@/hooks/use-playback";
import { PlaylistCreationProvider } from "@/hooks/use-playlist-creation";
import { SettingsProvider } from "@/hooks/use-settings";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS } from "@/lib/keyboard-shortcuts";
import { cn } from "@/lib/utils";

const LIBRARY_SIDEBAR_WIDTH = "15rem";

export function AppLayout() {
  const library = useMusicLibrary();
  const playback = usePlayback();
  const syncLibrary = playback.syncLibrary;
  const [queueOpen, setQueueOpen] = useState(false);
  const toggleQueue = () => setQueueOpen((open) => !open);
  const style: SidebarStyle = { "--sidebar-width": LIBRARY_SIDEBAR_WIDTH };

  useEffect(() => {
    syncLibrary(library);
  }, [library, syncLibrary]);

  if (!playback.isInitialized) return <div className="min-h-screen bg-page" />;

  return (
    <SidebarProvider className="h-svh flex-col bg-page text-primary" style={style}>
      <PlaylistCreationProvider>
        <SettingsProvider>
          <AppKeyboardShortcuts toggleQueue={toggleQueue} />
          <div className="relative flex min-h-0 flex-1 overflow-x-clip [--page-end:--spacing(14)] [--page-start:--spacing(6)] has-[[data-slot=sidebar][data-side=left][data-state=collapsed]]:[--page-start:--spacing(31)] has-[[data-slot=sidebar][data-side=right][data-state=expanded]]:[--page-end:--spacing(4)]">
            <AppSidebar />
            <SidebarInset className="my-2 mr-2 min-h-0 min-w-0 overflow-auto rounded-xl bg-raised ring-[0.5px] ring-separator scroll-area-scrollbar peer-data-[state=collapsed]:ml-2 [&_[data-slot=page-header]]:[-webkit-app-region:drag] [&_[data-slot=page-header]_:is(a,button,input)]:[-webkit-app-region:no-drag]">
              <div className="flex min-h-0 flex-1 flex-col">
                <PlaybackNotices
                  className={queueOpen ? "sr-only" : "not-empty:px-6 not-empty:pt-4"}
                  notices={playback.notices}
                  role="alert"
                />
                <Outlet />
              </div>
            </SidebarInset>
            <QueueSidebar onOpenChange={setQueueOpen} open={queueOpen} />
          </div>
          <AudioPlayerControls />
          <div
            className={cn(
              "pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-between pr-6",
              window.lume.isMac ? "pl-[83px]" : "pl-5",
            )}
          >
            <SidebarTrigger
              className="pointer-events-auto size-7 [-webkit-app-region:no-drag]"
              shortcut={{
                ariaKeyShortcuts: ariaKeyShortcuts(GLOBAL_SHORTCUTS.toggleSidebar.chord),
                label: <ShortcutKeys chord={GLOBAL_SHORTCUTS.toggleSidebar.chord} />,
              }}
            />
            <Button
              aria-controls="queue-sidebar"
              aria-expanded={queueOpen}
              aria-label={queueOpen ? "Close queue sidebar" : "Open queue sidebar"}
              className="pointer-events-auto size-7 aria-expanded:bg-transparent aria-expanded:hover:not-data-disabled:bg-hover [-webkit-app-region:no-drag]"
              onClick={toggleQueue}
              size="icon"
              type="button"
              variant="toolbar"
            >
              <SidebarSimpleIcon
                aria-hidden="true"
                className="-scale-x-100"
                weight={queueOpen ? "fill" : "regular"}
              />
            </Button>
          </div>
        </SettingsProvider>
      </PlaylistCreationProvider>
    </SidebarProvider>
  );
}
