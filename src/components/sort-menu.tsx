import { ArrowsDownUpIcon, CheckIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SORT_DIRECTIONS,
  SORT_FIELDS,
  sortByField,
  sortFieldInfo,
  sortName,
  trackSort,
  type SortUpdate,
  type TrackSort,
} from "@/lib/track-sort";

const FIELD_LABELS = SORT_FIELDS.map(({ label }) => label);

function SortCheckItem({
  children,
  isChecked,
  onClick,
  value,
}: {
  children: string;
  isChecked: boolean;
  onClick: () => void;
  value: string;
}) {
  return (
    <DropdownMenuRadioItem
      className="gap-1.5 pr-2 whitespace-nowrap [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden"
      closeOnClick
      onClick={onClick}
      value={value}
    >
      <span className="flex w-3.5 shrink-0">
        {isChecked && <CheckIcon aria-hidden="true" className="size-3" weight="bold" />}
      </span>
      {children}
    </DropdownMenuRadioItem>
  );
}

export function SortMenu({
  onSortChange,
  sort,
}: {
  onSortChange: (update: SortUpdate) => void;
  sort: TrackSort;
}) {
  const { directions, label: fieldLabel } = sortFieldInfo(sort.field);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Sort: ${sortName(sort, sort.field)}`}
            className="pr-2 pl-2.5 font-normal text-primary @max-3xl/page:w-7 @max-3xl/page:px-0"
            variant="ghost"
          />
        }
      >
        <ArrowsDownUpIcon aria-hidden="true" className="size-3.5 text-secondary" />
        <span className="grid justify-items-start @max-3xl/page:hidden">
          {FIELD_LABELS.map((label) => (
            <span
              aria-hidden={label !== fieldLabel}
              className={label === fieldLabel ? "[grid-area:1/1]" : "invisible [grid-area:1/1]"}
              key={label}
            >
              {label}
            </span>
          ))}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-50 max-w-none" finalFocus>
        <DropdownMenuRadioGroup aria-label="Sort by" value={sort.field}>
          {SORT_FIELDS.map(({ field, label }) => (
            <SortCheckItem
              isChecked={sort.field === field}
              key={field}
              onClick={() => onSortChange((current) => sortByField(current, field))}
              value={field}
            >
              {label}
            </SortCheckItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator className="bg-overlay-selected" />
        <DropdownMenuRadioGroup aria-label="Order" value={sort.direction}>
          {SORT_DIRECTIONS.map((direction) => (
            <SortCheckItem
              isChecked={sort.direction === direction}
              key={direction}
              onClick={() => onSortChange((current) => trackSort(current.field, direction))}
              value={direction}
            >
              {directions[direction]}
            </SortCheckItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
