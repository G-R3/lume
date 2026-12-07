import { useSidebar } from "@/components/ui/sidebar";
import { usePlayback } from "@/hooks/use-playback";
import { usePlaylistCreation } from "@/hooks/use-playlist-creation";
import { useOpenSearch } from "@/hooks/use-search";
import { useOpenSettings } from "@/hooks/use-settings";
import { useGlobalShortcuts } from "@/lib/keyboard-shortcuts";
import { useNavigationHistory } from "@/lib/navigation-history";

export function AppKeyboardShortcuts({ toggleQueue }: { toggleQueue: () => void }) {
  const playback = usePlayback();
  const sidebar = useSidebar();
  const openPlaylistCreation = usePlaylistCreation();
  const openSettings = useOpenSettings();
  const openSearch = useOpenSearch();
  const navigationHistory = useNavigationHistory();

  useGlobalShortcuts({
    togglePlayback: playback.togglePlayback,
    nextTrack: playback.next,
    previousTrack: playback.previous,
    toggleSidebar: sidebar.toggleSidebar,
    search: () => openSearch(),
    newPlaylist: () => openPlaylistCreation({ target: null }),
    toggleMute: playback.toggleMute,
    toggleQueue,
    goBack: navigationHistory.goBack,
    goForward: navigationHistory.goForward,
    openSettings: () => openSettings("folders"),
  });

  return null;
}
