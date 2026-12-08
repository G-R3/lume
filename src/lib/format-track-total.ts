import { formatTrackCount } from "./format-track-count";

export type TrackTotal = {
  readonly trackCount: number;
  readonly seconds: number;
  readonly filter?: { readonly matchedCount: number };
};

export function sumTrackSeconds(tracks: readonly { duration: number | null }[]) {
  return tracks.reduce((total, track) => total + (track.duration ?? 0), 0);
}

export function formatTrackTotal({ trackCount, seconds, filter }: TrackTotal) {
  if (filter) {
    if (filter.matchedCount === 0) return null;

    return `${filter.matchedCount.toLocaleString()} of ${formatTrackCount(trackCount)}`;
  }

  const count = formatTrackCount(trackCount);

  return trackCount === 0 || seconds <= 0 ? count : `${count}, ${formatHoursAndMinutes(seconds)}`;
}

export function formatHoursAndMinutes(seconds: number) {
  const totalMinutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes} min`;

  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}
