import { ImageIcon, TrashIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { PlaylistCoverArtwork } from "@/components/playlist-cover-artwork";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PlaylistCover } from "@/lib/playlist-cover";

export function PlaylistImagePicker({
  cover,
  onChoose,
  onRemove,
}: {
  cover: PlaylistCover;
  onChoose: (file: File) => void;
  onRemove: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chooseFile = () => fileInputRef.current?.click();

  return (
    <>
      <CoverButton cover={cover} onChooseFile={chooseFile} onRemove={onRemove} />
      <input
        accept="image/png,image/jpeg"
        aria-label="Image file"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";

          if (file) onChoose(file);
        }}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />
    </>
  );
}

function CoverButton({
  cover,
  onChooseFile,
  onRemove,
}: {
  cover: PlaylistCover;
  onChooseFile: () => void;
  onRemove: () => void;
}) {
  if (cover.kind === "placeholder") {
    return (
      <Button
        className="size-18 flex-col gap-1 rounded-lg border-[1.5px] border-dashed border-separator px-0 text-small font-normal"
        onClick={onChooseFile}
        type="button"
        variant="ghost"
      >
        <ImageIcon aria-hidden="true" className="size-4.5" />
        Add image
      </Button>
    );
  }

  const coverWithBadge = (
    <>
      <PlaylistCoverArtwork cover={cover} size="dialog" />
      <span
        aria-hidden="true"
        className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-[#151517bf] text-[#ffffffd9]"
      >
        <ImageIcon className="size-3" />
      </span>
    </>
  );

  if (cover.kind === "mosaic") {
    return (
      <Button
        aria-label="Choose image"
        className="relative size-18 rounded-lg"
        onClick={onChooseFile}
        size="icon"
        type="button"
        variant="ghost"
      >
        {coverWithBadge}
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="Change image"
            className="relative size-18 rounded-lg"
            size="icon"
            type="button"
            variant="ghost"
          />
        }
      >
        {coverWithBadge}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="inset-ring-0">
        <DropdownMenuItem
          className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
          onClick={onChooseFile}
        >
          <ImageIcon aria-hidden="true" />
          Choose image…
        </DropdownMenuItem>
        <DropdownMenuItem
          className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
          onClick={onRemove}
        >
          <TrashIcon aria-hidden="true" />
          Remove image
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
