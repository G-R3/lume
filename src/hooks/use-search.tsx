import { createContext, type ReactNode, useContext, useState } from "react";
import { SearchPanel } from "@/components/search-panel";

type OpenSearch = (initialQuery?: string) => void;

const SearchContext = createContext<OpenSearch | null>(null);

export function useOpenSearch() {
  const open = useContext(SearchContext);

  if (!open) throw new Error("useOpenSearch must be used within SearchProvider");

  return open;
}

export function SearchProvider({
  children,
  toggleQueue,
}: {
  children: ReactNode;
  toggleQueue: () => void;
}) {
  const [search, setSearch] = useState({ open: false, query: "" });

  const openSearch: OpenSearch = (initialQuery = "") =>
    setSearch({ open: true, query: initialQuery });

  return (
    <SearchContext.Provider value={openSearch}>
      {children}
      <SearchPanel
        onClose={() => setSearch((current) => ({ ...current, open: false }))}
        onQueryChange={(query) => setSearch((current) => ({ ...current, query }))}
        open={search.open}
        query={search.query}
        toggleQueue={toggleQueue}
      />
    </SearchContext.Provider>
  );
}
