import { useEffect, useState, useSyncExternalStore } from "react";
import { z } from "zod";

export type Sidebar = "library" | "queue";

export type OpenSidebars = Record<Sidebar, boolean>;

const FITS_BOTH_SIDEBARS_QUERY = "(min-width: 1100px)";

const STORAGE_KEY = "lume:open-sidebars";

const DEFAULT_OPEN_SIDEBARS: OpenSidebars = { library: true, queue: false };

const StoredOpenSidebarsSchema = z.object({ library: z.boolean(), queue: z.boolean() });

export function visibleSidebars(preferred: OpenSidebars, fitsBoth: boolean): OpenSidebars {
  if (fitsBoth || !preferred.library || !preferred.queue) return preferred;

  return { library: true, queue: false };
}

export function nextOpenSidebars(
  preferred: OpenSidebars,
  sidebar: Sidebar,
  open: boolean,
  fitsBoth: boolean,
): OpenSidebars {
  if (fitsBoth || !open) return { ...preferred, [sidebar]: open };

  return { library: sidebar === "library", queue: sidebar === "queue" };
}

function readOpenSidebars() {
  try {
    const parsed = StoredOpenSidebarsSchema.safeParse(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"),
    );

    if (parsed.success) return parsed.data;
  } catch {}

  return DEFAULT_OPEN_SIDEBARS;
}

function subscribeToWindowWidth(listener: () => void) {
  const query = window.matchMedia(FITS_BOTH_SIDEBARS_QUERY);
  query.addEventListener("change", listener);

  return () => query.removeEventListener("change", listener);
}

export function useSidebarLayout() {
  const fitsBoth = useSyncExternalStore(
    subscribeToWindowWidth,
    () => window.matchMedia(FITS_BOTH_SIDEBARS_QUERY).matches,
  );

  const [preferred, setPreferred] = useState(readOpenSidebars);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferred));
    } catch {}
  }, [preferred]);

  return {
    visible: visibleSidebars(preferred, fitsBoth),
    setOpen: (sidebar: Sidebar, open: boolean) =>
      setPreferred((current) => nextOpenSidebars(current, sidebar, open, fitsBoth)),
  };
}
