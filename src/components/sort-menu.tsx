import { ArrowsDownUpIcon, CheckIcon } from "@phosphor-icons/react";
import { SortArrow } from "@/components/sort-arrow";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  sortFieldInfo,
  SORT_FIELDS,
  sortName,
  type SortField,
  type TrackSort,
} from "@/lib/track-sort";
import { cn } from "@/lib/utils";

const FIELD_LABELS = SORT_FIELDS.map(({ label }) => label);

const DIRECTION_LABELS = [
  ...new Set(SORT_FIELDS.flatMap(({ directions }) => [directions.asc, directions.desc])),
];

function WidestLabelSlot({
  className,
  labels,
  shown,
}: {
  className: string;
  labels: readonly string[];
  shown: string | null;
}) {
  return (
    <span className={cn("grid", className)}>
      {labels.map((label) => (
        <span
          aria-hidden={label !== shown}
          className={label === shown ? "[grid-area:1/1]" : "invisible [grid-area:1/1]"}
          key={label}
        >
          {label}
        </span>
      ))}
    </span>
  );
}

export function SortMenu({
  onStepSort,
  sort,
}: {
  onStepSort: (field: SortField) => void;
  sort: TrackSort;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Sort: ${sortName(sort, sort.field)}`}
            className="h-7 gap-1.5 pr-2 pl-2.5 font-normal text-primary @max-3xl/page:w-7 @max-3xl/page:px-0"
            variant="ghost"
          />
        }
      >
        <ArrowsDownUpIcon aria-hidden="true" className="size-3.5 text-secondary" />
        <WidestLabelSlot
          className="justify-items-start @max-3xl/page:hidden"
          labels={FIELD_LABELS}
          shown={sortFieldInfo(sort.field).label}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-none inset-ring-0" finalFocus>
        <DropdownMenuRadioGroup value={sort.field}>
          {SORT_FIELDS.map((option) => {
            const isSorted = sort.field === option.field;

            return (
              <DropdownMenuRadioItem
                className="h-6 gap-1.5 pr-2 whitespace-nowrap [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden"
                closeOnClick
                key={option.field}
                onClick={() => onStepSort(option.field)}
                value={option.field}
              >
                <span className="flex w-3.5 shrink-0">
                  {isSorted && <CheckIcon aria-hidden="true" className="size-3" weight="bold" />}
                </span>
                {option.label}
                <span className="ml-auto flex items-center gap-1 pl-2.5 text-meta whitespace-nowrap text-secondary">
                  <WidestLabelSlot
                    className="justify-items-end"
                    labels={DIRECTION_LABELS}
                    shown={isSorted ? option.directions[sort.direction] : null}
                  />
                  <span className={isSorted ? "contents" : "invisible contents"}>
                    <SortArrow direction={sort.direction} />
                  </span>
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
