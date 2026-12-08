import { SidebarSimpleIcon } from "@phosphor-icons/react";
import { Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppKeyboardShortcuts } from "@/components/app-keyboard-shortcuts";
import { AudioPlayerControls } from "@/components/audio-player-controls";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { HistoryButtons } from "@/pages/layout/history-buttons";
import { PlaybackNotices } from "@/pages/layout/playback-notices";
import { AppSidebar } from "@/pages/layout/sidebar";
import { RightSidebar, type RightSidebarTab } from "@/pages/layout/right-sidebar";
import { Button } from "@/components/ui/button";
import {
  SidebarInset,
  SidebarProvider,
  type SidebarStyle,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { usePlayback } from "@/hooks/use-playback";
import { PlaylistCreationProvider } from "@/hooks/use-playlist-creation";
import { SearchProvider } from "@/hooks/use-search";
import { SettingsProvider } from "@/hooks/use-settings";
import { TrackDetailsContext } from "@/hooks/use-track-details";
import { TrackDragProvider } from "@/hooks/use-track-drag";
import type { TrackDetailsRequest } from "@/lib/track-details";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS } from "@/lib/keyboard-shortcuts";
import { useSidebarLayout } from "@/lib/sidebar-layout";
import { cn } from "@/lib/utils";

const LIBRARY_SIDEBAR_WIDTH = "15rem";

export function AppLayout() {
  const library = useMusicLibrary();
  const playback = usePlayback();
  const syncLibrary = playback.syncLibrary;
  const sidebars = useSidebarLayout();
  const rightSidebarOpen = sidebars.visible.queue;
  const [rightSidebarTab, setRightSidebarTab] = useState<RightSidebarTab>("queue");
  const [detailsRequest, setDetailsRequest] = useState<TrackDetailsRequest | null>(null);
  const toggleRightSidebar = () => sidebars.setOpen("queue", !rightSidebarOpen);
  const activeTrackId = playback.activeTrack?.id ?? null;

  if (detailsRequest && detailsRequest.activeTrackId !== activeTrackId) setDetailsRequest(null);

  const showTrackDetails = (trackId: number) => {
    setDetailsRequest({ activeTrackId, trackId });
    setRightSidebarTab("details");
    sidebars.setOpen("queue", true);
  };

  const style: SidebarStyle = { "--sidebar-width": LIBRARY_SIDEBAR_WIDTH };

  useEffect(() => {
    syncLibrary(library);
  }, [library, syncLibrary]);

  if (!playback.isInitialized) return <div className="min-h-screen bg-page" />;

  return (
    <SidebarProvider
      className="h-svh flex-col bg-page text-primary"
      onOpenChange={(open) => sidebars.setOpen("library", open)}
      open={sidebars.visible.library}
      style={style}
    >
      <PlaylistCreationProvider>
        <SettingsProvider>
          <SearchProvider toggleQueue={toggleRightSidebar}>
            <TrackDragProvider>
              <AppKeyboardShortcuts toggleQueue={toggleRightSidebar} />
              <TrackDetailsContext.Provider value={{ request: detailsRequest, showTrackDetails }}>
                <div className="relative flex min-h-0 flex-1 overflow-x-clip [--page-end:--spacing(14)] [--page-start:--spacing(6)] has-[[data-slot=sidebar][data-side=left][data-state=collapsed]]:[--page-start:--spacing(47)] has-[[data-slot=sidebar][data-side=right][data-state=expanded]]:[--page-end:--spacing(4)]">
                  <AppSidebar />
                  <SidebarInset className="@container/page my-2 mr-2 min-h-0 min-w-0 overflow-auto rounded-xl bg-raised ring-[0.5px] ring-separator scroll-area-scrollbar peer-data-[state=collapsed]:ml-2 [&_[data-slot=page-header]]:[-webkit-app-region:drag] [&_[data-slot=page-header]_:is(a,button,input)]:[-webkit-app-region:no-drag]">
                    <div className="flex min-h-0 flex-1 flex-col">
                      <PlaybackNotices
                        className={rightSidebarOpen ? "sr-only" : "not-empty:px-6 not-empty:pt-4"}
                        notices={playback.notices}
                        role="alert"
                      />
                      <Outlet />
                    </div>
                  </SidebarInset>
                  <RightSidebar
                    onOpenChange={(open) => sidebars.setOpen("queue", open)}
                    onTabChange={setRightSidebarTab}
                    open={rightSidebarOpen}
                    tab={rightSidebarTab}
                  />
                </div>
              </TrackDetailsContext.Provider>
              <AudioPlayerControls />
              <div
                className={cn(
                  "pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-between pr-6",
                  window.lume.isMac ? "pl-[83px]" : "pl-5",
                )}
              >
                <div className="flex gap-2.25">
                  <SidebarTrigger
                    className="pointer-events-auto [-webkit-app-region:no-drag]"
                    shortcut={{
                      ariaKeyShortcuts: ariaKeyShortcuts(GLOBAL_SHORTCUTS.toggleSidebar.chord),
                      label: <ShortcutKeys chord={GLOBAL_SHORTCUTS.toggleSidebar.chord} />,
                    }}
                  />
                  <HistoryButtons />
                </div>
                <Button
                  aria-controls="right-sidebar"
                  aria-expanded={rightSidebarOpen}
                  aria-label={rightSidebarOpen ? "Close right sidebar" : "Open right sidebar"}
                  className="pointer-events-auto aria-expanded:bg-transparent aria-expanded:text-secondary aria-expanded:hover:not-data-disabled:bg-control [-webkit-app-region:no-drag]"
                  onClick={toggleRightSidebar}
                  size="icon"
                  type="button"
                  variant="toolbar"
                >
                  <SidebarSimpleIcon
                    aria-hidden="true"
                    className="-scale-x-100"
                    weight={rightSidebarOpen ? "fill" : "regular"}
                  />
                </Button>
              </div>
            </TrackDragProvider>
          </SearchProvider>
        </SettingsProvider>
      </PlaylistCreationProvider>
    </SidebarProvider>
  );
}
