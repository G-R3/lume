import { useDeferredValue, useLayoutEffect, useRef, useState } from "react";
import { TrackCount } from "@/pages/tracks/track-count";
import { useLibraryReveal } from "@/hooks/use-onboarding";
import { FilterField, type FilterFieldHandle } from "@/components/filter-field";
import { FilterNoResults } from "@/components/filter-no-results";
import { LibraryOnboarding } from "@/components/library-onboarding";
import { SortMenu } from "@/components/sort-menu";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { formatTotalDuration } from "@/lib/format-duration";
import { formatTrackCount } from "@/lib/format-track-count";
import { useLibraryMutation, useScanningSources } from "@/lib/library-query";
import { presentLibrarySources, type SourceEmpty } from "@/lib/source-presentation";
import { matchesTrackFilter, parseTrackFilter } from "@/lib/track-filter";
import { libraryRows, sortRows } from "@/lib/track-sort";
import { cn } from "@/lib/utils";
import { useViewSort } from "@/lib/view-sort";
import { LibraryStatus } from "@/pages/tracks/library-status";
import { TrackList } from "@/components/track-list/track-list";

const ALL_TRACKS = { kind: "all-tracks" } as const;

export function TracksPage() {
  const library = useMusicLibrary();
  const [sort, stepSort] = useViewSort(ALL_TRACKS);
  const reveal = useLibraryReveal();
  const onListReady = reveal.onListReady;
  const [filterText, setFilterText] = useState("");
  const filter = parseTrackFilter(useDeferredValue(filterText));
  const filterRef = useRef<FilterFieldHandle>(null);
  const sources = presentLibrarySources(library, useScanningSources(), useMinuteClock());
  const listed = libraryRows(library.tracks);
  const isLibraryVisible = useSidebar().open;

  useLayoutEffect(() => {
    if (listed.length === 0) onListReady(null);
  }, [listed.length, onListReady]);

  if (sources.empty.kind !== "hidden") return <EmptyLibrary empty={sources.empty} />;

  const sorted = sortRows(ALL_TRACKS, listed, sort);
  const items = filter ? sorted.filter((row) => matchesTrackFilter(row.track, filter)) : sorted;
  const unavailableCount = items.filter((row) => !row.track.available).length;
  const totalDurationText = formatTotalDuration(items.map((row) => row.track));

  const unavailableText =
    unavailableCount > 0 ? ` · ${unavailableCount.toLocaleString()} unavailable` : "";

  const clearFilter = () => {
    setFilterText("");
    filterRef.current?.focus();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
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
          <h1 className="shrink-0 text-title font-bold text-primary">Tracks</h1>
          <p className="truncate text-body/4.5 text-secondary tabular-nums">
            {filter ? (
              <>
                {formatTrackCount(items.length)}
                {" · "}
                {totalDurationText}
                {unavailableText}
              </>
            ) : (
              <TrackCount total={listed.length} isRevealing={reveal.isRevealing}>
                {" · "}
                {totalDurationText}
                {unavailableText}
              </TrackCount>
            )}
          </p>
          <LibraryStatus notice={sources.notice} />
        </div>
        <FilterField
          aria-label="Filter tracks"
          className={cn("w-50", isLibraryVisible && "@max-3xl/page:w-40")}
          onValueChange={setFilterText}
          placeholder="Filter tracks"
          ref={filterRef}
          value={filterText}
        />
        <SortMenu onStepSort={stepSort} sort={sort} />
      </header>
      {(items.length > 0 || filter) && (
        <TrackList
          caption="Tracks"
          filter={filter?.normalizedText ?? null}
          items={items}
          onReady={onListReady}
          onStepSort={stepSort}
          sort={sort}
          source={ALL_TRACKS}
        >
          {filter && items.length === 0 && (
            <FilterNoResults filterText={filter.text} onClear={clearFilter} />
          )}
        </TrackList>
      )}
    </div>
  );
}

function EmptyLibrary({ empty }: { empty: Exclude<SourceEmpty, { kind: "hidden" }> }) {
  const libraryMutation = useLibraryMutation();

  const chooseFolderButton = (
    <Button
      busy={
        (libraryMutation.isPending && libraryMutation.variables?.kind === "add-source") ||
        (empty.kind === "add" && empty.scanning)
      }
      className="h-7 font-[590]"
      disabled={libraryMutation.isPending || empty.scanning}
      onClick={() => libraryMutation.mutate({ kind: "add-source" })}
      type="button"
      variant="primary"
    >
      {empty.chooseLabel}
    </Button>
  );

  return (
    <div className="flex flex-1 items-center justify-center overflow-clip px-6 pb-6">
      <LibraryOnboarding
        actions={
          empty.kind === "no-audio" ? (
            <>
              {chooseFolderButton}
              <Button
                busy={empty.scanning}
                className="h-7 font-[590]"
                disabled={libraryMutation.isPending}
                onClick={() =>
                  libraryMutation.mutate({ kind: "rescan-source", sourceId: empty.sourceId })
                }
                type="button"
              >
                Scan again
              </Button>
            </>
          ) : (
            chooseFolderButton
          )
        }
        description={empty.description}
        errorMessage={libraryMutation.error?.message}
        title={empty.title}
      />
    </div>
  );
}
