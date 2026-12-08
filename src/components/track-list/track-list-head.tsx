import { SortArrow } from "@/components/sort-arrow";
import { sortFieldInfo, sortName, type SortField, type TrackSort } from "@/lib/track-sort";
import { cn } from "@/lib/utils";

export function TrackListHead({
  onStepSort,
  sort,
}: {
  onStepSort?: (field: SortField) => void;
  sort: TrackSort;
}) {
  return (
    <thead className="sticky top-0 z-10 text-left text-meta text-secondary">
      <tr aria-rowindex={1} className="*:bg-raised">
        <th className="h-7.75 w-11 border-b border-separator pl-2 font-normal" scope="col">
          #
        </th>
        <SortableHeader field="title" onStepSort={onStepSort} sort={sort} />
        <SortableHeader
          buttonClassName="pl-4"
          className="hidden w-[30%] @lg/page:table-cell @6xl/page:w-100"
          field="album"
          onStepSort={onStepSort}
          sort={sort}
        />
        <SortableHeader
          buttonClassName="pl-4"
          className="hidden w-36 @3xl/page:table-cell"
          field="added"
          onStepSort={onStepSort}
          sort={sort}
        />
        <th className="h-7.75 w-8 border-b border-separator font-normal" scope="col">
          <span className="sr-only">Like</span>
        </th>
        <SortableHeader
          buttonClassName="flex-row-reverse pr-2"
          className="w-18"
          field="duration"
          onStepSort={onStepSort}
          sort={sort}
        />
      </tr>
    </thead>
  );
}

function SortableHeader({
  buttonClassName,
  className,
  field,
  onStepSort,
  sort,
}: {
  buttonClassName?: string;
  className?: string;
  field: SortField;
  onStepSort?: (field: SortField) => void;
  sort: TrackSort;
}) {
  const direction = sort.field === field ? sort.direction : null;

  return (
    <th
      aria-sort={direction === null ? undefined : direction === "asc" ? "ascending" : "descending"}
      className={cn("h-7.75 border-b border-separator p-0 font-normal", className)}
      scope="col"
    >
      <button
        aria-label={sortName(sort, field)}
        className={cn(
          "group/sort flex h-7.75 w-full cursor-pointer items-center gap-1 focus-visible:-outline-offset-1",
          direction === null
            ? "text-secondary hover:text-primary focus-visible:text-primary"
            : "text-primary",
          buttonClassName,
        )}
        onClick={() => onStepSort?.(field)}
        type="button"
      >
        {sortFieldInfo(field).label}
        <SortArrow direction={direction} />
      </button>
    </th>
  );
}
