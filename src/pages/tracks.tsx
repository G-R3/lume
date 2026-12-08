import { useDeferredValue, useLayoutEffect, useRef, useState } from "react";
import { TrackCount } from "@/pages/tracks/track-count";
import { useLibraryReveal } from "@/hooks/use-onboarding";
import type { FilterFieldHandle } from "@/components/filter-field";
import { FilterNoResults } from "@/components/filter-no-results";
import { LibraryOnboarding } from "@/components/library-onboarding";
import { Button } from "@/components/ui/button";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { formatTrackTotal, sumTrackSeconds } from "@/lib/format-track-total";
import { useLibraryMutation, useScanningSources } from "@/lib/library-query";
import { presentLibrarySources, type SourceEmpty } from "@/lib/source-presentation";
import { matchesTrackFilter, parseTrackFilter } from "@/lib/track-filter";
import { libraryRows, sortRows } from "@/lib/track-sort";
import { useViewSort } from "@/lib/view-sort";
import { LibraryStatus } from "@/pages/tracks/library-status";
import { TrackList } from "@/components/track-list/track-list";
import { TrackPageHeader } from "@/components/track-page-header";

const ALL_TRACKS = { kind: "all-tracks" } as const;

export function TracksPage() {
  const library = useMusicLibrary();
  const [sort, updateSort] = useViewSort(ALL_TRACKS);
  const reveal = useLibraryReveal();
  const onListReady = reveal.onListReady;
  const [filterText, setFilterText] = useState("");
  const filter = parseTrackFilter(useDeferredValue(filterText));
  const filterRef = useRef<FilterFieldHandle>(null);
  const sources = presentLibrarySources(library, useScanningSources(), useMinuteClock());
  const listed = libraryRows(library.tracks);

  useLayoutEffect(() => {
    if (listed.length === 0) onListReady(null);
  }, [listed.length, onListReady]);

  if (sources.empty.kind !== "hidden") return <EmptyLibrary empty={sources.empty} />;

  const sorted = sortRows(ALL_TRACKS, listed, sort);
  const items = filter ? sorted.filter((row) => matchesTrackFilter(row.track, filter)) : sorted;

  const totalText = formatTrackTotal({
    filter: filter ? { matchedCount: items.length } : undefined,
    seconds: sumTrackSeconds(listed.map((row) => row.track)),
    trackCount: listed.length,
  });

  const clearFilter = () => {
    setFilterText("");
    filterRef.current?.focus();
  };

  const header = (
    <TrackPageHeader
      filter={{ onTextChange: setFilterText, ref: filterRef, text: filterText }}
      sort={{ onSortChange: updateSort, sort }}
      title="Tracks"
    >
      {totalText !== null && sources.notice.kind === "none" && (
        <p className="truncate text-body/4.5 text-secondary tabular-nums">
          {filter ? (
            totalText
          ) : (
            <TrackCount
              isRevealing={reveal.isRevealing}
              total={listed.length}
              totalText={totalText}
            />
          )}
        </p>
      )}
      <LibraryStatus notice={sources.notice} />
    </TrackPageHeader>
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {items.length > 0 || filter ? (
        <TrackList
          caption="Tracks"
          filter={filter?.normalizedText ?? null}
          header={header}
          selectionHeaderLayout="compact"
          items={items}
          onReady={onListReady}
          onSortChange={updateSort}
          sort={sort}
          source={ALL_TRACKS}
        >
          {filter && items.length === 0 && (
            <FilterNoResults filterText={filter.text} onClear={clearFilter} />
          )}
        </TrackList>
      ) : (
        header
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
