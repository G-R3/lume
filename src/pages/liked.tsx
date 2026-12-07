import { Navigate } from "@tanstack/react-router";
import { useDeferredValue, useRef, useState } from "react";
import { EmptyTrackList } from "@/components/empty-track-list";
import type { FilterFieldHandle } from "@/components/filter-field";
import { FilterNoResults } from "@/components/filter-no-results";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { TrackList } from "@/components/track-list/track-list";
import { SELECTION_CHORDS } from "@/components/track-list/selection/selection-shortcuts";
import { TrackPageHeader } from "@/components/track-page-header";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { formatTotalDuration } from "@/lib/format-duration";
import { formatTrackCount } from "@/lib/format-track-count";
import { ariaKeyShortcuts } from "@/lib/keyboard-shortcuts";
import { useScanningSources } from "@/lib/library-query";
import { presentLibrarySources } from "@/lib/source-presentation";
import { matchesTrackFilter, parseTrackFilter } from "@/lib/track-filter";
import { likedRows, sortRows } from "@/lib/track-sort";
import { useViewSort } from "@/lib/view-sort";

const LIKED = { kind: "liked" } as const;

export function LikedPage() {
  const library = useMusicLibrary();
  const sources = presentLibrarySources(library, useScanningSources(), useMinuteClock());
  const [sort, stepSort] = useViewSort(LIKED);
  const [filterText, setFilterText] = useState("");
  const filter = parseTrackFilter(useDeferredValue(filterText));
  const filterRef = useRef<FilterFieldHandle>(null);
  const liked = likedRows(library.tracks);

  if (sources.empty.kind !== "hidden") return <Navigate replace to="/" />;

  if (liked.length === 0)
    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <TrackPageHeader title="Liked" />
        <EmptyTrackList title="No liked tracks yet">
          Click the heart on any track, or press{" "}
          <span className="sr-only">{ariaKeyShortcuts(SELECTION_CHORDS.like)}</span>
          <ShortcutKeys chord={SELECTION_CHORDS.like} />.
        </EmptyTrackList>
      </div>
    );

  const sorted = sortRows(LIKED, liked, sort);
  const items = filter ? sorted.filter((row) => matchesTrackFilter(row.track, filter)) : sorted;
  const unavailableCount = items.filter((row) => !row.track.available).length;

  const clearFilter = () => {
    setFilterText("");
    filterRef.current?.focus();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <TrackList
        caption="Liked"
        filter={filter?.normalizedText ?? null}
        selectionHeaderLayout="compact"
        header={
          <TrackPageHeader
            filter={{ onTextChange: setFilterText, ref: filterRef, text: filterText }}
            sort={{ onStepSort: stepSort, sort }}
            title="Liked"
          >
            <p className="truncate text-body/4.5 text-secondary tabular-nums">
              {formatTrackCount(items.length)}
              {" · "}
              {formatTotalDuration(items.map((row) => row.track))}
              {unavailableCount > 0 && ` · ${unavailableCount.toLocaleString()} unavailable`}
            </p>
          </TrackPageHeader>
        }
        items={items}
        onStepSort={stepSort}
        sort={sort}
        source={LIKED}
      >
        {filter && items.length === 0 && (
          <FilterNoResults filterText={filter.text} onClear={clearFilter} />
        )}
      </TrackList>
    </div>
  );
}
