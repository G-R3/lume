import type { TrackSort } from "@/lib/track-sort";
import { TrackListHead } from "@/components/track-list/track-list-head";

const SKELETON_ROWS = [
  [144, 88, 120, 1],
  [112, 64, 160, 0.8],
  [176, 104, 88, 0.6],
  [96, 72, 136, 0.45],
  [152, 88, 104, 0.3],
  [128, 96, 120, 0.15],
];

export function TrackListSkeleton({ isPlaylist, sort }: { isPlaylist: boolean; sort: TrackSort }) {
  return (
    <div aria-hidden="true" className="@container" inert>
      <table className="w-full table-fixed border-separate border-spacing-0 px-2 select-none">
        <TrackListHead isPlaylist={isPlaylist} sort={sort} />
        <tbody className="before:table-row before:h-1">
          {SKELETON_ROWS.map(([title, artist, album, opacity], index) => (
            <tr className="*:h-10" key={index} style={{ opacity }}>
              {isPlaylist && <td />}
              <td className="pl-4">
                <div className="flex items-center gap-2">
                  <span className="size-8 shrink-0 rounded-sm bg-control" />
                  <span className="flex flex-col gap-1.5">
                    <span className="h-2 rounded-xs bg-control" style={{ width: title }} />
                    <span className="h-2 rounded-xs bg-control" style={{ width: artist }} />
                  </span>
                </div>
              </td>
              <td className="hidden pl-4 @3xl:table-cell">
                <span className="block h-2 rounded-xs bg-control" style={{ width: album }} />
              </td>
              <td className="hidden @3xl:table-cell" />
              <td />
              <td className="pr-4">
                <span className="ml-auto block h-2 w-7 rounded-xs bg-control" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
