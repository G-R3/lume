import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { Fragment, type KeyboardEvent, useId, useState } from "react";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { filterPlaylists, type PlaylistMatch } from "@/lib/playlist-filter";
import type { Destination } from "@/components/track-list/actions/add-to-playlist-flow";

type PickerOption = { kind: "create" } | { kind: "playlist"; match: PlaylistMatch };

const CREATE_OPTION: PickerOption = { kind: "create" };

export function PlaylistPicker({
  onCreate,
  onPick,
}: {
  onCreate: () => void;
  onPick: (destination: Destination) => void;
}) {
  const { playlists } = useMusicLibrary();
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const listId = useId();
  const matches = filterPlaylists(playlists, query);

  const options: PickerOption[] = [
    CREATE_OPTION,
    ...matches.map((match): PickerOption => ({ kind: "playlist", match })),
  ];

  const firstMatchIndex = query.trim() && matches.length > 0 ? 1 : null;

  const highlighted =
    highlightedIndex !== null && highlightedIndex < options.length
      ? highlightedIndex
      : firstMatchIndex;

  const optionId = (index: number) => `${listId}-${index}`;

  const choose = (option: PickerOption) => {
    if (option.kind === "create") onCreate();
    else onPick({ playlistId: option.match.playlist.id, title: option.match.playlist.title });
  };

  const highlight = (index: number) => {
    setHighlightedIndex(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.stopPropagation();

      return;
    }

    if (event.key === "Escape" || event.key === "Tab") return;

    if (event.key === "ArrowLeft" && query === "") return;

    event.stopPropagation();

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();

      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = highlighted ?? (step === 1 ? -1 : options.length);

      highlight((from + step + options.length) % options.length);

      return;
    }

    if (event.key === "Enter" && highlighted !== null) {
      event.preventDefault();
      choose(options[highlighted]);
    }
  };

  return (
    <>
      <div className="flex h-6 shrink-0 items-center gap-[9px] rounded-sm bg-raised pr-2 pl-[9px] inset-ring inset-ring-focus">
        <MagnifyingGlassIcon aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
        <input
          aria-activedescendant={highlighted === null ? undefined : optionId(highlighted)}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded="true"
          aria-label="Find a playlist"
          autoFocus
          className="h-full min-w-0 flex-1 bg-transparent text-body text-primary outline-none placeholder:text-secondary"
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightedIndex(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Find a playlist"
          role="combobox"
          spellCheck={false}
          value={query}
        />
      </div>
      <div
        aria-label="Playlists"
        className="mt-1 flex min-h-0 flex-col overflow-y-auto overscroll-contain"
        id={listId}
        role="listbox"
      >
        {options.map((option, index) => (
          <Fragment key={option.kind === "create" ? "create" : option.match.playlist.id}>
            <div
              aria-selected={index === highlighted}
              className="flex h-6 shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-body text-primary select-none aria-selected:bg-hover"
              id={optionId(index)}
              onClick={() => choose(option)}
              onMouseDown={(event) => event.preventDefault()}
              onPointerMove={() => setHighlightedIndex(index)}
              role="option"
            >
              {option.kind === "create" ? (
                <>
                  <PlusIcon aria-hidden="true" className="size-4 shrink-0" />
                  New playlist…
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate pl-6">
                    {option.match.title[0]}
                    <span className="font-bold">{option.match.title[1]}</span>
                    {option.match.title[2]}
                  </span>
                  <span className="shrink-0 text-meta text-secondary tabular-nums">
                    {option.match.playlist.trackCount.toLocaleString()}
                  </span>
                </>
              )}
            </div>
            {index === 0 && options.length > 1 && (
              <div aria-hidden="true" className="mx-2 my-[5px] h-px shrink-0 bg-separator" />
            )}
          </Fragment>
        ))}
      </div>
      {matches.length === 0 && query.trim() !== "" && (
        <p className="flex h-6 shrink-0 items-center pl-8 text-body text-secondary">
          No playlists found
        </p>
      )}
    </>
  );
}
