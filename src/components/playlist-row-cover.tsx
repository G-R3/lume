import { PlaylistCoverArtwork } from "@/components/playlist-cover-artwork";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { playlistCover } from "@/lib/playlist-cover";
import { usePlaylist } from "@/lib/playlist-query";
import { getTracksById } from "@/lib/tracks-by-id";

export function PlaylistRowCover({ playlistId }: { playlistId: number }) {
  const { tracks } = useMusicLibrary();
  const playlist = usePlaylist(playlistId).data;
  const tracksById = getTracksById(tracks);

  const cover = playlistCover(
    playlist?.imageUrl ?? null,
    playlist?.tracks.map((entry) => tracksById.get(entry.trackId)?.artworkUrl ?? null) ?? [],
  );

  return <PlaylistCoverArtwork cover={cover} size="row" />;
}
