import { useRef } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FieldError } from "@/components/ui/field";
import {
  type ConfirmationPhase,
  describeDuplicates,
  type DuplicateChoice,
} from "@/components/track-list/actions/add-to-playlist-flow";

type DuplicateTracksDialogProps = {
  addingMode: DuplicateChoice | null;
  confirmation: ConfirmationPhase;
  error: string | null;
  onChoose: (mode: DuplicateChoice) => void;
  onDismiss: () => void;
  onExited: () => void;
  open: boolean;
};

export function DuplicateTracksDialog({
  addingMode,
  confirmation,
  error,
  onChoose,
  onDismiss,
  onExited,
  open,
}: DuplicateTracksDialogProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  const { destination, duplicates, target } = confirmation;
  const hasNewTracks = duplicates.newTrackCount > 0;
  const isAdding = addingMode !== null;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onDismiss();
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) onExited();
      }}
    >
      <AlertDialogContent
        className="top-33 translate-y-0 bg-overlay p-0 inset-ring-0 surface-overlay"
        initialFocus={primaryRef}
      >
        <AlertDialogHeader className="gap-1.5 px-5 pt-5 pb-0">
          <AlertDialogTitle>Add to {destination.title}?</AlertDialogTitle>
          <AlertDialogDescription className="leading-4.5">
            {describeDuplicates(duplicates, target, destination.title)}
          </AlertDialogDescription>
          <FieldError>{error}</FieldError>
        </AlertDialogHeader>

        <AlertDialogFooter className="rounded-none border-t-0 bg-transparent px-5 pt-6 pb-5">
          <AlertDialogCancel
            className="h-7 ring-[0.5px] ring-separator inset-ring-0"
            disabled={isAdding}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            busy={addingMode === "allow"}
            className={
              hasNewTracks ? "h-7 ring-[0.5px] ring-separator inset-ring-0" : "h-7 font-semibold"
            }
            disabled={isAdding}
            onClick={() => onChoose("allow")}
            ref={hasNewTracks ? undefined : primaryRef}
            variant={hasNewTracks ? "secondary" : "primary"}
          >
            Add anyway
          </AlertDialogAction>
          {hasNewTracks && (
            <AlertDialogAction
              busy={addingMode === "skip"}
              className="h-7 font-semibold"
              disabled={isAdding}
              onClick={() => onChoose("skip")}
              ref={primaryRef}
              variant="primary"
            >
              Add only new
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
