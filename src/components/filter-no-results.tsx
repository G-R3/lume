import { Button } from "@/components/ui/button";
import { useOpenSearch } from "@/hooks/use-search";

export function FilterNoResults({
  filterText,
  onClear,
  playlistTitle,
}: {
  filterText: string;
  onClear: () => void;
  playlistTitle?: string;
}) {
  const openSearch = useOpenSearch();

  return (
    <div
      className="flex flex-col items-center gap-4 px-6 pt-18"
      data-slot="filter-no-results"
      role="status"
    >
      <p className="max-w-full truncate text-heading font-[590] text-primary" dir="auto">
        {playlistTitle === undefined
          ? `No tracks match “${filterText}”`
          : `No tracks in ${playlistTitle} match “${filterText}”`}
      </p>
      <div className="flex gap-2">
        {playlistTitle !== undefined && (
          <Button
            className="h-7 font-[510] inset-ring-[0.5px]"
            onClick={() => openSearch(filterText)}
            variant="secondary"
          >
            Search all tracks
          </Button>
        )}
        <Button
          className="h-7 gap-2 font-[510] inset-ring-[0.5px]"
          onClick={onClear}
          variant="secondary"
        >
          Clear filter
          <span aria-hidden="true" className="text-meta text-secondary">
            esc
          </span>
        </Button>
      </div>
    </div>
  );
}
