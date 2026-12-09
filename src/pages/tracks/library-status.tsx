import { WarningIcon } from "@phosphor-icons/react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useOpenSettings } from "@/hooks/use-settings";

export function LibraryStatus({ notice }: { notice: string | null }) {
  const openSettings = useOpenSettings();

  if (notice === null) return null;

  return (
    <div className="flex min-w-0">
      <Tooltip disableHoverablePopup>
        <TooltipTrigger
          className="flex min-w-0 items-baseline gap-1.5 rounded-sm text-left"
          data-slot="library-notice"
          onClick={() => openSettings("folders")}
        >
          <WarningIcon aria-hidden="true" className="size-3.5 shrink-0 self-center fill-warning" />
          <span className="truncate text-body/[18px] text-primary">{notice}</span>
        </TooltipTrigger>
        <TooltipContent side="bottom">Manage folders</TooltipContent>
      </Tooltip>
    </div>
  );
}
