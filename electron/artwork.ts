import { and, eq, notExists } from "drizzle-orm";
import type { LibraryTransaction } from "./database";
import { ArtworkTable, PlaylistsTable, TracksTable } from "./database/schema";

export function deleteUnusedArtwork(transaction: LibraryTransaction) {
  transaction
    .delete(ArtworkTable)
    .where(
      and(
        notExists(
          transaction
            .select({ id: TracksTable.id })
            .from(TracksTable)
            .where(eq(TracksTable.artworkId, ArtworkTable.id)),
        ),
        notExists(
          transaction
            .select({ id: PlaylistsTable.id })
            .from(PlaylistsTable)
            .where(eq(PlaylistsTable.imageArtworkId, ArtworkTable.id)),
        ),
      ),
    )
    .run();
}
