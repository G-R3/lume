import { FolderSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import type { Track } from "@shared/library";
import { TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import { SidebarContent } from "@/components/ui/sidebar";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { usePlayback } from "@/hooks/use-playback";
import { useTrackDetails } from "@/hooks/use-track-details";
import { formatArtists } from "@/lib/format-artist";
import { useLibraryRevision } from "@/lib/library-query";
import { showInFolderLabel, showTrackInFolder } from "@/lib/show-track-in-folder";
import { detailsTrackId, listTrackDetails } from "@/lib/track-details";
import { getTracksById } from "@/lib/tracks-by-id";

export function TrackDetails() {
  const { activeTrack } = usePlayback();
  const { request } = useTrackDetails();
  const tracksById = getTracksById(useMusicLibrary().tracks);
  const trackId = detailsTrackId(request, activeTrack?.id ?? null);

  const track =
    trackId === null || trackId === activeTrack?.id
      ? activeTrack
      : (tracksById.get(trackId) ?? activeTrack);

  if (!track) {
    return (
      <div className="flex flex-col gap-1 px-5">
        <p className="text-body font-medium text-primary">Nothing playing</p>
        <p className="text-meta text-secondary">Double-click a track to play it.</p>
      </div>
    );
  }

  return <TrackDetailsContent track={track} />;
}

function TrackDetailsContent({ track }: { track: Track }) {
  const revision = useLibraryRevision();

  const file = useQuery({
    networkMode: "always",
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === track.id ? previous : undefined,
    queryFn: () => window.lume.loadTrackFile(track.id),
    queryKey: ["track-file", track.id, revision],
  }).data;

  return (
    <SidebarContent className="gap-4 px-5 pb-5 scroll-area-scrollbar [scrollbar-width:auto]! [&::-webkit-scrollbar]:block!">
      <TrackArtwork artworkUrl={track.artworkUrl} className="size-70 rounded-lg" />
      <div className="flex flex-col gap-0.5">
        <h3 className="text-heading font-semibold text-primary" dir="auto">
          {track.title}
        </h3>
        <p className="text-body/4.5 text-secondary" dir="auto">
          {formatArtists(track.artists)}
        </p>
      </div>
      <dl className="flex flex-col gap-1.5 pt-1 text-meta">
        {listTrackDetails(track, file).map(({ label, value }) => (
          <div className="flex gap-3" key={label}>
            <dt className="w-19 shrink-0 text-secondary">{label}</dt>
            <dd className="min-w-0 text-primary tabular-nums wrap-anywhere" dir="auto">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col items-start gap-2 border-t border-separator pt-4">
        <p className="text-meta wrap-anywhere text-secondary select-text">{file?.displayPath}</p>
        <Button
          className="pr-3 pl-2.5"
          onClick={() => showTrackInFolder(track)}
          size="compact"
          type="button"
          variant="secondary"
        >
          <FolderSimpleIcon aria-hidden="true" />
          {showInFolderLabel()}
        </Button>
      </div>
    </SidebarContent>
  );
}
