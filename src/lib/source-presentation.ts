import type { LibrarySource, MusicLibrary, TrackUnavailableReason } from "@shared/library";
import { formatTrackCount } from "./format-track-count";
import { libraryRows } from "./track-sort";

export const TRACK_UNAVAILABLE_LABELS: Record<TrackUnavailableReason, string> = {
  "file-missing": "File missing",
  "source-forgotten": "Folder removed",
  "source-missing": "Not connected",
  "source-off": "Folder off",
  "source-permission": "No access",
  "source-unreadable": "Can’t read folder",
};

const PERMISSION_DETAIL =
  "Lume does not have permission to read this folder. Allow access in System Settings, then try again.";

export type FolderPresentation = {
  id: number;
  path: string;
  displayPath: string;
  name: string;
  enabled: boolean;
  hasIssue: boolean;
  scanning: boolean;
  statusText: string | null;
  tooltip: string | undefined;
  trackCountText: string | null;
  scanLabel: "Scan again" | "Rescan" | null;
};

export type LibraryEmpty =
  | { kind: "choose-folder" }
  | { kind: "scanning"; folderName: string }
  | { kind: "no-audio"; folderName: string };

const CHOOSE_FOLDER: LibraryEmpty = { kind: "choose-folder" };

type FolderIssue = "missing" | "permission" | "failed";

export function presentLibrarySources(library: MusicLibrary, scanning: ReadonlySet<number>) {
  return {
    folders: library.sources.map((source) =>
      whileScanning(presentFolder(source), scanning.has(source.id)),
    ),
    notice: presentNotice(library),
  };
}

function whileScanning(folder: FolderPresentation, scanning: boolean): FolderPresentation {
  if (!scanning || !folder.enabled) return folder;

  return {
    ...folder,
    hasIssue: false,
    scanning: true,
    statusText: "Scanning…",
    trackCountText: null,
  };
}

function presentFolder(source: LibrarySource): FolderPresentation {
  const { status } = source;

  const folder = {
    displayPath: source.displayPath,
    enabled: status.kind !== "off",
    id: source.id,
    name: getSourceName(source.path),
    path: source.path,
    scanning: false,
  };

  switch (status.kind) {
    case "off":
      return {
        ...folder,
        hasIssue: false,
        scanLabel: null,
        statusText: "Off · hidden from library",
        tooltip: undefined,
        trackCountText: null,
      };
    case "unscanned":
      return {
        ...folder,
        hasIssue: false,
        scanLabel: "Rescan",
        statusText: "Not scanned yet",
        tooltip: undefined,
        trackCountText: null,
      };
    case "scanned":
      return {
        ...folder,
        hasIssue: false,
        scanLabel: "Rescan",
        statusText: status.trackCount === 0 ? "No audio found" : null,
        tooltip: undefined,
        trackCountText: status.trackCount === 0 ? null : formatTrackCount(status.trackCount),
      };
    case "missing":
    case "permission":
    case "failed": {
      const detail = displayDetail(status);

      return {
        ...folder,
        hasIssue: true,
        scanLabel: "Scan again",
        statusText: status.kind === "missing" ? "Unavailable" : `Couldn’t scan · ${detail}`,
        tooltip: detail,
        trackCountText: null,
      };
    }
  }
}

function displayDetail(status: { kind: FolderIssue; errorMessage: string }) {
  if (status.kind === "permission") return PERMISSION_DETAIL;

  return status.errorMessage || "Unknown scan error.";
}

function folderIssue(source: LibrarySource): FolderIssue | null {
  const { kind } = source.status;

  return kind === "missing" || kind === "permission" || kind === "failed" ? kind : null;
}

function presentNotice(library: MusicLibrary): string | null {
  const failing = library.sources.filter((source) => folderIssue(source) !== null);

  if (failing.length > 1) return `${failing.length} folders need attention`;

  if (failing.length === 1) {
    const [source] = failing;
    const name = getSourceName(source.path);

    return folderIssue(source) === "missing"
      ? `${name} is unavailable`
      : `${name} couldn’t be scanned`;
  }

  if (library.sources.length > 0 && library.sources.every(({ status }) => status.kind === "off")) {
    return "All folders are off";
  }

  const missingCount = library.tracks.filter(
    (track) => track.unavailableReason === "file-missing",
  ).length;

  if (missingCount > 0) {
    return `${missingCount.toLocaleString()} ${missingCount === 1 ? "track is" : "tracks are"} missing`;
  }

  return null;
}

export function presentLibraryEmpty(
  library: MusicLibrary,
  scanning: ReadonlySet<number>,
): LibraryEmpty | null {
  if (
    libraryRows(library.tracks).length > 0 ||
    library.sources.some((source) => source.status.kind === "off" || folderIssue(source) !== null)
  ) {
    return null;
  }

  const scanningSource = library.sources.find(
    (source) => scanning.has(source.id) || source.status.kind === "unscanned",
  );

  if (scanningSource) return { folderName: getSourceName(scanningSource.path), kind: "scanning" };

  const scanned = library.sources
    .filter((source) => source.status.kind === "scanned")
    .reduce<MusicLibrary["sources"][number] | null>(
      (latest, source) => (latest && latest.id > source.id ? latest : source),
      null,
    );

  return scanned ? { folderName: getSourceName(scanned.path), kind: "no-audio" } : CHOOSE_FOLDER;
}

function getSourceName(path: string) {
  return path.split(/[/\\]/).filter(Boolean).at(-1) ?? path;
}
