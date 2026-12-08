import type { Track, TrackFile } from "@shared/library";
import { formatDuration } from "./format-duration";

export type TrackDetail = { label: string; value: string };

export type TrackDetailsRequest = {
  readonly trackId: number;
  readonly activeTrackId: number | null;
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const decimalFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

const FILE_SIZE_UNITS = ["bytes", "KB", "MB", "GB", "TB"] as const;

export function listTrackDetails(track: Track, file: TrackFile | null | undefined): TrackDetail[] {
  return [
    { label: "Album", value: track.album ?? "" },
    { label: "Track", value: formatTrackPosition(track) },
    { label: "Year", value: track.year?.toString() ?? "" },
    { label: "Genre", value: track.genres.join(", ") },
    { label: "Duration", value: track.duration === null ? "" : formatDuration(track.duration) },
    { label: "Format", value: formatAudioFormat(track) },
    { label: "Bitrate", value: track.bitrate ? `${Math.round(track.bitrate / 1000)} kbps` : "" },
    { label: "Size", value: file ? formatFileSize(file.size) : "" },
    { label: "Added", value: dateFormatter.format(track.addedAt) },
    { label: "Liked", value: track.likedAt === null ? "" : dateFormatter.format(track.likedAt) },
  ].filter((detail) => detail.value !== "");
}

export function detailsTrackId(request: TrackDetailsRequest | null, activeTrackId: number | null) {
  return request?.activeTrackId === activeTrackId ? request.trackId : activeTrackId;
}

function formatTrackPosition({ trackNumber, trackTotal }: Track) {
  if (trackNumber === null) return "";

  return trackTotal === null ? String(trackNumber) : `${trackNumber} of ${trackTotal}`;
}

function formatAudioFormat(track: Track) {
  return [
    track.format,
    track.bitsPerSample && `${track.bitsPerSample}-bit`,
    track.sampleRate && `${decimalFormatter.format(track.sampleRate / 1000)} kHz`,
    track.channelCount && formatChannels(track.channelCount),
  ]
    .filter(Boolean)
    .join(" · ");
}

function formatChannels(channelCount: number) {
  if (channelCount === 1) return "Mono";

  if (channelCount === 2) return "Stereo";

  return `${channelCount} channels`;
}

function formatFileSize(bytes: number) {
  let value = bytes;
  let unit = 0;

  while (value >= 1000 && unit < FILE_SIZE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }

  return `${unit === 0 ? value : decimalFormatter.format(value)} ${FILE_SIZE_UNITS[unit]}`;
}
