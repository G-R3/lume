import type { SortField } from "@/lib/track-sort";

export type TrackColumn = {
  className: string;
  header: { sortField: SortField } | { label: string; isLabelHidden?: boolean };
  isEndAligned?: boolean;
};

export const TRACK_COLUMNS = {
  number: { className: "w-11 pl-2", header: { label: "#" } },
  title: { className: "pr-4", header: { sortField: "title" } },
  album: {
    className: "hidden w-28 @lg/page:table-cell @3xl/page:w-50",
    header: { sortField: "album" },
  },
  added: { className: "hidden w-28 pl-4 @3xl/page:table-cell", header: { sortField: "added" } },
  like: { className: "w-8", header: { label: "Like", isLabelHidden: true } },
  duration: { className: "w-16 text-right", header: { sortField: "duration" }, isEndAligned: true },
  more: { className: "w-11 pr-2 text-right", header: { label: "Actions", isLabelHidden: true } },
} satisfies Record<string, TrackColumn>;
