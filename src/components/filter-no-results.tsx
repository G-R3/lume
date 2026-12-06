import { Button } from "@/components/ui/button";

export function FilterNoResults({
  filterText,
  onClear,
}: {
  filterText: string;
  onClear: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center gap-4 px-6 pt-18"
      data-slot="filter-no-results"
      role="status"
    >
      <p className="max-w-full truncate text-heading font-semibold text-primary" dir="auto">
        No tracks match “{filterText}”
      </p>
      <Button className="h-7" onClick={onClear} variant="secondary">
        Clear filter
      </Button>
    </div>
  );
}
