import {
  PauseIcon,
  PlayIcon,
  ShuffleAngularIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { Track } from "@shared/library";
import { TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@/components/ui/slider";
import { usePlayback, usePlaybackTime } from "@/hooks/use-playback";
import { pausesOnToggle } from "@/lib/playback-phase";
import { formatArtists } from "@/lib/format-artist";
import { formatDuration } from "@/lib/format-duration";
import { cn } from "@/lib/utils";

export function AudioPlayerControls() {
  const playback = usePlayback();

  return (
    <header
      aria-label="Player"
      className="flex h-18 w-full shrink-0 items-center px-5 select-none [&_button]:motion-reduce:transition-none [&_button]:motion-reduce:active:not-data-disabled:scale-100"
      data-slot="player"
    >
      <PlayerMetadata track={playback.activeTrack} />
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5" data-slot="player-unit">
        <div className="flex items-center gap-1.25" data-slot="player-transport">
          <Button
            aria-label="Shuffle"
            aria-pressed={playback.shuffleEnabled}
            className={cn(
              "size-7",
              playback.shuffleEnabled &&
                "text-accent hover:not-data-disabled:text-accent focus-visible:text-accent",
            )}
            disabled={!playback.isInitialized || playback.queue === null}
            onClick={() => playback.setShuffleEnabled(!playback.shuffleEnabled)}
            size="icon"
            type="button"
            variant="toolbar"
          >
            <ShuffleAngularIcon aria-hidden="true" />
          </Button>
          <Button
            aria-label="Previous track"
            className="size-7 text-primary"
            disabled={!playback.activeTrack}
            onClick={playback.previous}
            size="icon"
            type="button"
            variant="ghost"
          >
            <SkipBackIcon aria-hidden="true" className="size-4.5" weight="fill" />
          </Button>
          <Button
            aria-label={pausesOnToggle(playback.phase) ? "Pause" : "Play"}
            className="relative mx-1.5 size-8.5 rounded-full"
            data-phase={playback.phase.kind}
            disabled={!playback.activeTrack}
            onClick={playback.togglePlayback}
            size="icon"
            type="button"
            variant="primary"
          >
            {pausesOnToggle(playback.phase) ? (
              <PauseIcon aria-hidden="true" weight="fill" />
            ) : (
              <PlayIcon aria-hidden="true" weight="fill" />
            )}
            {playback.phase.kind === "failed" && (
              <WarningCircleIcon
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-page text-danger"
                data-slot="playback-failed-badge"
                weight="fill"
              />
            )}
          </Button>
          <Button
            aria-label="Next track"
            className="size-7 text-primary"
            disabled={!playback.canGoNext}
            onClick={playback.next}
            size="icon"
            type="button"
            variant="ghost"
          >
            <SkipForwardIcon aria-hidden="true" className="size-4.5" weight="fill" />
          </Button>
          <span aria-hidden="true" className="size-7" />
        </div>
        <PlayerProgress key={playback.activeQueueItemId} />
      </div>
      <div
        className="flex w-[clamp(--spacing(75),25vw,--spacing(90))] shrink-0 items-center justify-end gap-1"
        data-slot="player-utilities"
      >
        <Button
          aria-label={playback.isMuted ? "Unmute audio" : "Mute audio"}
          aria-pressed={playback.isMuted}
          className="size-7 [&_svg]:size-3.5"
          onClick={playback.toggleMute}
          size="icon"
          type="button"
          variant="toolbar"
        >
          {playback.isMuted ? (
            <SpeakerSlashIcon aria-hidden="true" />
          ) : (
            <SpeakerHighIcon aria-hidden="true" />
          )}
        </Button>
        <Slider
          aria-label="Volume"
          className="w-25"
          data-slot="player-volume"
          format={{ style: "percent" }}
          largeStep={0.1}
          max={1}
          min={0}
          onValueChange={playback.setVolume}
          step={0.01}
          thumbAlignment="center"
          value={playback.isMuted ? 0 : playback.volume}
        >
          <SliderControl>
            <SliderTrack>
              <SliderIndicator className="bg-(--color-text-secondary)" />
            </SliderTrack>
            <SliderThumb aria-label="Volume" />
          </SliderControl>
        </Slider>
      </div>
    </header>
  );
}

function PlayerMetadata({ track }: { track: Track | null }) {
  return (
    <div
      className="flex w-[clamp(--spacing(75),25vw,--spacing(90))] shrink-0 items-center gap-3"
      data-slot="player-track"
    >
      {track ? (
        <TrackArtwork artworkUrl={track.artworkUrl} className="size-12" />
      ) : (
        <span
          className="block size-12 shrink-0 rounded-sm bg-raised"
          data-slot="player-idle-artwork"
        />
      )}
      <div className="flex min-w-0 flex-col">
        <bdi
          className={cn(
            "truncate",
            track ? "text-body font-semibold text-primary" : "text-meta text-secondary",
          )}
          data-slot="player-title"
          title={track?.title}
        >
          {track?.title ?? "Double-click a track to play"}
        </bdi>
        {track && (
          <bdi
            className="truncate text-meta text-secondary"
            data-slot="player-artist"
            title={formatArtists(track.artists)}
          >
            {formatArtists(track.artists)}
          </bdi>
        )}
      </div>
    </div>
  );
}

function PlayerProgress() {
  const playback = usePlayback();
  const currentTime = usePlaybackTime();
  const [previewTime, setPreviewTime] = useState<number | null>(null);
  const displayedTime = Math.max(0, Math.min(previewTime ?? currentTime, playback.duration));

  const elapsed = !playback.activeTrack
    ? "--:--"
    : (playback.duration >= 3600 && displayedTime < 3600
        ? `0:${formatDuration(displayedTime).padStart(5, "0")}`
        : formatDuration(displayedTime)
      ).padStart(formatDuration(playback.duration).length, "0");

  const remaining =
    playback.activeTrack && playback.duration > 0
      ? `−${formatDuration(Math.max(0, playback.duration - displayedTime))}`
      : "--:--";

  return (
    <div
      className="group/progress flex w-120 max-w-full items-center gap-3"
      data-slot="player-progress"
    >
      <span
        className={cn(
          "w-8.5 shrink-0 text-right text-small tabular-nums group-has-data-dragging/progress:text-primary",
          !playback.activeTrack
            ? "text-disabled"
            : previewTime !== null
              ? "text-primary"
              : "text-secondary",
        )}
        data-slot="player-elapsed"
      >
        {elapsed}
      </span>
      {playback.activeTrack ? (
        <Slider
          aria-label="Playback position in seconds"
          className="min-w-0 flex-1"
          data-slot="player-seek"
          disabled={playback.duration <= 0}
          largeStep={10}
          max={playback.duration > 0 ? playback.duration : 1}
          min={0}
          onPointerCancel={() => setPreviewTime(null)}
          onValueChange={setPreviewTime}
          onValueCommitted={(value) => {
            playback.seek(value);
            setPreviewTime(null);
          }}
          step={0.001}
          thumbAlignment="edge"
          value={displayedTime}
        >
          <SliderControl className="h-3.5">
            <SliderTrack>
              <SliderIndicator />
            </SliderTrack>
            <SliderThumb
              aria-label="Playback position in seconds"
              onKeyDown={(event) => {
                if (playback.duration <= 0) return;

                const step = event.shiftKey ? 10 : 1;

                const value = {
                  ArrowRight: displayedTime + step,
                  ArrowUp: displayedTime + step,
                  ArrowLeft: displayedTime - step,
                  ArrowDown: displayedTime - step,
                  PageUp: displayedTime + 10,
                  PageDown: displayedTime - 10,
                  Home: 0,
                  End: playback.duration,
                }[event.key];

                if (value === undefined) return;
                event.preventDefault();
                event.stopPropagation();
                playback.seek(Math.max(0, Math.min(value, playback.duration)));
                setPreviewTime(null);
              }}
            />
          </SliderControl>
        </Slider>
      ) : (
        <span className="h-1 min-w-0 flex-1 rounded-xs bg-track" data-slot="player-idle-progress" />
      )}
      <span
        className={cn(
          "w-8.5 shrink-0 text-small tabular-nums",
          playback.activeTrack ? "text-secondary" : "text-disabled",
        )}
        data-slot="player-remaining"
      >
        {remaining}
      </span>
    </div>
  );
}
