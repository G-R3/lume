import type { ReactNode, Ref } from "react";
import { FilterField, type FilterFieldHandle } from "@/components/filter-field";
import { SortMenu } from "@/components/sort-menu";
import { useSidebar } from "@/components/ui/sidebar";
import type { SortUpdate, TrackSort } from "@/lib/track-sort";
import { cn } from "@/lib/utils";

export function TrackPageHeader({
  children,
  filter,
  sort,
  title,
}: {
  children?: ReactNode;
  filter?: { text: string; onTextChange: (text: string) => void; ref: Ref<FilterFieldHandle> };
  sort?: { sort: TrackSort; onSortChange: (update: SortUpdate) => void };
  title: string;
}) {
  const isLibraryVisible = useSidebar().open;

  return (
    <header
      className={cn(
        "flex h-13 shrink-0 items-center gap-2 pr-(--page-end) pl-(--page-start)",
        !isLibraryVisible &&
          "@max-3xl/page:h-auto @max-3xl/page:flex-wrap @max-3xl/page:justify-end @max-3xl/page:gap-x-1 @max-3xl/page:gap-y-0 @max-3xl/page:pt-3 @max-3xl/page:pl-6",
      )}
      data-slot="page-header"
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 items-baseline gap-4",
          !isLibraryVisible &&
            "@max-3xl/page:order-last @max-3xl/page:basis-full @max-3xl/page:pt-4 @max-3xl/page:pb-3",
        )}
      >
        <h1 className="shrink-0 text-title font-bold text-primary">{title}</h1>
        {children}
      </div>
      {filter && (
        <FilterField
          aria-label="Filter tracks"
          className={cn(
            "w-50",
            isLibraryVisible && "@max-3xl/page:w-40",
            !isLibraryVisible &&
              filter.text !== "" &&
              "@max-3xl/page:ml-[calc(var(--page-start)-1rem)] @max-3xl/page:w-auto @max-3xl/page:min-w-0 @max-3xl/page:flex-1",
          )}
          onValueChange={filter.onTextChange}
          placeholder="Filter tracks"
          ref={filter.ref}
          value={filter.text}
        />
      )}
      {sort && <SortMenu onSortChange={sort.onSortChange} sort={sort.sort} />}
    </header>
  );
}
