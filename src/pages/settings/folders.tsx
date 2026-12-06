import {
  ArrowClockwiseIcon,
  DotsThreeIcon,
  FolderMinusIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { useLibraryMutation, useScanningSources } from "@/lib/library-query";
import { type FolderPresentation, presentLibrarySources } from "@/lib/source-presentation";
import { cn } from "@/lib/utils";

type LibraryMutation = ReturnType<typeof useLibraryMutation>;

type LibraryCommand = Parameters<LibraryMutation["mutate"]>[0];

function useFolderCommand() {
  const libraryMutation = useLibraryMutation();

  const run = (command: LibraryCommand, failure: string) =>
    libraryMutation.mutate(command, {
      onError: (error) => {
        toast.add({ description: error.message, title: failure, type: "error" });
      },
    });

  return { isPending: libraryMutation.isPending, run };
}

export function FolderSettings() {
  const addFolder = useFolderCommand();

  const { folders } = presentLibrarySources(
    useMusicLibrary(),
    useScanningSources(),
    useMinuteClock(),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <p className="flex-1 text-body/4.5 text-secondary">
          Lume plays music from these folders where they are. Nothing gets copied or moved.
        </p>
        <Button
          busy={addFolder.isPending}
          className="h-7 px-3 has-data-[icon=inline-start]:pl-3"
          onClick={() => addFolder.run({ kind: "add-source" }, "Couldn’t add folder")}
          type="button"
          variant="primary"
        >
          {!addFolder.isPending && (
            <PlusIcon
              aria-hidden="true"
              className="size-3"
              data-icon="inline-start"
              weight="bold"
            />
          )}
          Add folder
        </Button>
      </div>

      {folders.length === 0 ? (
        <div className="flex flex-col gap-0.5 rounded-lg bg-[light-dark(#0000000a,#ffffff0a)] px-3.5 py-3 inset-ring-[0.5px] inset-ring-separator">
          <h4 className="text-body text-primary">No folders</h4>
          <p className="text-meta text-secondary">
            Add a folder of audio files to build your library.
          </p>
        </div>
      ) : (
        <ul
          aria-label="Folders"
          className="flex flex-col rounded-lg bg-[light-dark(#0000000a,#ffffff0a)] inset-ring-[0.5px] inset-ring-separator"
        >
          {folders.map((folder, index) => (
            <Fragment key={folder.id}>
              {index > 0 && (
                <li aria-hidden="true" className="ml-3.5 h-[0.5px] shrink-0 bg-separator" />
              )}
              <FolderRow folder={folder} />
            </Fragment>
          ))}
        </ul>
      )}
    </div>
  );
}

function FolderRow({ folder }: { folder: FolderPresentation }) {
  const command = useFolderCommand();
  const { hasIssue, name, scanning } = folder;
  const isOff = !folder.enabled;
  const isBusy = command.isPending;

  const detail = [folder.path, folder.trackCountText, folder.statusText]
    .filter(Boolean)
    .join(" · ");

  const onForget = () =>
    command.run({ kind: "forget-source", sourceId: folder.id }, "Couldn’t forget folder");

  const onRescan = () =>
    command.run({ kind: "rescan-source", sourceId: folder.id }, "Couldn’t scan folder");

  const onToggle = () =>
    command.run(
      { enabled: !folder.enabled, kind: "set-source-enabled", sourceId: folder.id },
      folder.enabled ? "Couldn’t turn folder off" : "Couldn’t turn folder on",
    );

  return (
    <li className="flex h-14 shrink-0 items-center gap-3 px-3.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className={cn("truncate text-body", isOff ? "text-secondary" : "text-primary")}>
          {name}
        </p>
        <p
          className={cn(
            "truncate text-meta",
            isOff ? "text-disabled" : hasIssue ? "text-warning" : "text-secondary",
          )}
          title={folder.tooltip ?? folder.path}
        >
          {detail}
        </p>
      </div>
      {folder.scanLabel === "Scan again" && (
        <Button
          busy={scanning}
          className="rounded-md px-2.5 inset-ring-0"
          disabled={isBusy}
          onClick={onRescan}
          size="sm"
          type="button"
        >
          Scan again
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`More options for ${name}`}
              className="size-7"
              disabled={isBusy}
              size="icon"
              static
              variant="row-action"
            />
          }
        >
          <DotsThreeIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="inset-ring-0">
          {folder.scanLabel === "Rescan" && (
            <DropdownMenuItem
              className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
              disabled={scanning}
              onClick={onRescan}
            >
              <ArrowClockwiseIcon aria-hidden="true" />
              Rescan
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
            onClick={onForget}
          >
            <FolderMinusIcon aria-hidden="true" />
            Forget folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Switch
        aria-label={`Enable ${name}`}
        checked={folder.enabled}
        className="h-5 w-8 [&_[data-slot=switch-thumb]]:size-4 [&_[data-slot=switch-thumb]]:data-checked:bg-overlay [&_[data-slot=switch-thumb]]:data-unchecked:bg-[#fff] [&_[data-slot=switch-thumb]]:data-unchecked:shadow-[0_1px_2px_light-dark(#00000026,transparent),0_0_0_0.5px_light-dark(#0000000f,transparent)]"
        disabled={isBusy}
        onCheckedChange={onToggle}
      />
    </li>
  );
}
