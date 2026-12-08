import type { TrackSort } from "@/lib/track-sort";
import { TRACK_COLUMNS } from "@/components/track-list/track-columns";
import { TrackListHead } from "@/components/track-list/track-list-head";

const SKELETON_ROWS = [
  [144, 88, 120, 1],
  [112, 64, 160, 0.8],
  [176, 104, 88, 0.6],
  [96, 72, 136, 0.45],
  [152, 88, 104, 0.3],
  [128, 96, 120, 0.15],
];

export function TrackListSkeleton({ sort }: { sort: TrackSort }) {
  return (
    <div aria-hidden="true" inert>
      <table className="w-full table-fixed border-separate border-spacing-0 px-4 select-none">
        <TrackListHead sort={sort} />
        <tbody className="before:table-row before:h-1">
          {SKELETON_ROWS.map(([title, artist, album, opacity], index) => (
            <tr className="*:h-12" key={index} style={{ opacity }}>
              <td className={TRACK_COLUMNS.number.className} />
              <td className={TRACK_COLUMNS.title.className}>
                <div className="flex items-center gap-3">
                  <span className="size-8 shrink-0 rounded-sm bg-control" />
                  <span className="flex flex-col gap-1.5">
                    <span className="h-2 rounded-xs bg-control" style={{ width: title }} />
                    <span className="h-2 rounded-xs bg-control" style={{ width: artist }} />
                  </span>
                </div>
              </td>
              <td className={TRACK_COLUMNS.album.className}>
                <span className="block h-2 max-w-full rounded-xs bg-control" style={{ width: album }} />
              </td>
              <td className={TRACK_COLUMNS.added.className} />
              <td className={TRACK_COLUMNS.like.className} />
              <td className={TRACK_COLUMNS.duration.className}>
                <span className="ml-auto block h-2 w-7 rounded-xs bg-control" />
              </td>
              <td className={TRACK_COLUMNS.more.className} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
