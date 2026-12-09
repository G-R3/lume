import { CaretLeftIcon, CaretRightIcon, type Icon } from "@phosphor-icons/react";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS, type ListedShortcut } from "@/lib/keyboard-shortcuts";
import { useNavigationHistory } from "@/lib/navigation-history";

export function HistoryButtons() {
  const navigationHistory = useNavigationHistory();

  return (
    <div className="flex">
      <HistoryButton
        disabled={!navigationHistory.canGoBack}
        icon={CaretLeftIcon}
        onClick={navigationHistory.goBack}
        shortcut={GLOBAL_SHORTCUTS.goBack}
      />
      <HistoryButton
        disabled={!navigationHistory.canGoForward}
        icon={CaretRightIcon}
        onClick={navigationHistory.goForward}
        shortcut={GLOBAL_SHORTCUTS.goForward}
      />
    </div>
  );
}

function HistoryButton({
  disabled,
  icon: HistoryIcon,
  onClick,
  shortcut,
}: {
  disabled: boolean;
  icon: Icon;
  onClick: () => void;
  shortcut: ListedShortcut;
}) {
  return (
    <Tooltip disableHoverablePopup>
      <TooltipTrigger
        render={
          <Button
            aria-keyshortcuts={ariaKeyShortcuts(shortcut.chord)}
            aria-label={shortcut.label}
            className="pointer-events-auto data-disabled:text-disabled data-disabled:not-aria-busy:opacity-100 [-webkit-app-region:no-drag]"
            disabled={disabled}
            onClick={onClick}
            size="icon"
            type="button"
            variant="toolbar"
          />
        }
      >
        <HistoryIcon aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {shortcut.label}
        <span className="flex items-center text-secondary">
          <ShortcutKeys chord={shortcut.chord} />
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
