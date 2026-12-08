import { HourglassIcon, MusicNotesIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { PlayingMeter } from "@/components/playing-meter";
import type { PlaybackPhase } from "@/lib/playback-phase";
import { cn } from "@/lib/utils";

export function TrackArtwork({
  artworkUrl,
  className,
  phase,
}: {
  artworkUrl: string | null;
  className?: string;
  phase?: PlaybackPhase;
}) {
  const [failedArtworkUrl, setFailedArtworkUrl] = useState<string | null>(null);

  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-sm bg-control outline -outline-offset-1 outline-separator",
        className,
      )}
      data-slot="track-artwork"
    >
      <MusicNotesIcon aria-hidden="true" className="size-[43.75%] text-disabled" />
      {artworkUrl && artworkUrl !== failedArtworkUrl && (
        <img
          alt=""
          className="absolute inset-0 size-full object-cover"
          onError={() => setFailedArtworkUrl(artworkUrl)}
          src={artworkUrl}
        />
      )}
      {phase && <PlaybackPhaseIcon className="absolute inset-0 bg-scrim" phase={phase} />}
    </span>
  );
}

export function TrackArtworkStack({
  entries,
}: {
  entries: readonly { artworkUrl: string | null; sourceEntryId: number }[];
}) {
  return (
    <span aria-hidden="true" className="flex shrink-0">
      {entries.slice(0, 3).map((entry) => (
        <TrackArtwork
          artworkUrl={entry.artworkUrl}
          className="size-3.5 rounded-[2px] not-first:-ml-2"
          key={entry.sourceEntryId}
        />
      ))}
    </span>
  );
}

export function PlaybackPhaseIcon({
  className,
  phase,
}: {
  className?: string;
  phase: PlaybackPhase;
}) {
  const mark = describePlaybackPhase(phase);

  if (!mark) return null;

  return (
    <span
      aria-label={mark.label}
      className={cn("grid place-items-center", className)}
      data-phase={phase.kind}
      data-slot="playback-phase"
      role="img"
    >
      {mark.icon}
    </span>
  );
}

function describePlaybackPhase(phase: PlaybackPhase) {
  switch (phase.kind) {
    case "stopped":
      return null;
    case "loading":
      return {
        label: "Loading",
        icon: <HourglassIcon aria-hidden="true" className="size-3.5 text-primary" weight="bold" />,
      };
    case "playing":
      return { label: "Playing", icon: <PlayingMeter playing /> };
    case "paused":
      return { label: "Paused", icon: <PlayingMeter playing={false} /> };
    case "failed":
      return {
        label: "Couldn’t play",
        icon: (
          <WarningCircleIcon aria-hidden="true" className="size-3.5 text-danger" weight="fill" />
        ),
      };
  }
}
