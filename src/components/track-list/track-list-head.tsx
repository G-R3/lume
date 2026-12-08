import { SortArrow } from "@/components/sort-arrow";
import {
  nextSort,
  sortFieldInfo,
  sortName,
  type SortField,
  type SortUpdate,
  type TrackSort,
} from "@/lib/track-sort";
import { cn } from "@/lib/utils";
import { TRACK_COLUMNS, type TrackColumn } from "@/components/track-list/track-columns";

const COLUMNS: [string, TrackColumn][] = Object.entries(TRACK_COLUMNS);

export function TrackListHead({
  onSortChange,
  sort,
}: {
  onSortChange?: (update: SortUpdate) => void;
  sort: TrackSort;
}) {
  return (
    <thead className="sticky top-0 z-10 text-left text-meta text-secondary">
      <tr aria-rowindex={1} className="*:h-7.75 *:border-b *:border-separator *:bg-raised">
        {COLUMNS.map(([key, column]) =>
          "sortField" in column.header ? (
            <SortableHeader
              className={column.className}
              field={column.header.sortField}
              isEndAligned={column.isEndAligned === true}
              key={key}
              onSortChange={onSortChange}
              sort={sort}
            />
          ) : (
            <th className={cn("font-normal", column.className)} key={key} scope="col">
              {column.header.isLabelHidden ? (
                <span className="sr-only">{column.header.label}</span>
              ) : (
                column.header.label
              )}
            </th>
          ),
        )}
      </tr>
    </thead>
  );
}

function SortableHeader({
  className,
  field,
  isEndAligned,
  onSortChange,
  sort,
}: {
  className: string;
  field: SortField;
  isEndAligned: boolean;
  onSortChange?: (update: SortUpdate) => void;
  sort: TrackSort;
}) {
  const direction = sort.field === field ? sort.direction : null;

  return (
    <th
      aria-sort={direction === null ? undefined : direction === "asc" ? "ascending" : "descending"}
      className={cn("font-normal", className)}
      scope="col"
    >
      <button
        aria-label={sortName(sort, field)}
        className={cn(
          "group/sort flex h-7.75 w-full cursor-pointer items-center gap-1 focus-visible:-outline-offset-1",
          isEndAligned && "flex-row-reverse",
          direction === null
            ? "text-secondary hover:text-primary focus-visible:text-primary"
            : "text-primary",
        )}
        onClick={() => onSortChange?.((current) => nextSort(current, field))}
        type="button"
      >
        {sortFieldInfo(field).label}
        <SortArrow direction={direction} />
      </button>
    </th>
  );
}
