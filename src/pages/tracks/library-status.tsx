import { WarningIcon } from "@phosphor-icons/react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useOpenSettings } from "@/hooks/use-settings";
import { useLibraryMutation } from "@/lib/library-query";

export function LibraryStatus({ notice }: { notice: string | null }) {
  const libraryError = useLibraryMutation().error;
  const openSettings = useOpenSettings();
  const title = libraryError?.message ?? notice;

  if (title === null) return null;

  return (
    <div className="flex min-w-0" role={libraryError ? "alert" : undefined}>
      <Tooltip disableHoverablePopup>
        <TooltipTrigger
          className="flex min-w-0 items-baseline gap-1.5 rounded-sm text-left"
          data-slot="library-notice"
          onClick={() => openSettings("folders")}
        >
          <WarningIcon aria-hidden="true" className="size-3.5 shrink-0 self-center fill-warning" />
          <span className="truncate text-body/[18px] text-primary">{title}</span>
        </TooltipTrigger>
        <TooltipContent side="bottom">Manage folders</TooltipContent>
      </Tooltip>
    </div>
  );
}
