import type { ReactNode } from "react";
import { WarningIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useOpenSettings } from "@/hooks/use-settings";
import { useLibraryMutation } from "@/lib/library-query";
import type { SourceNotice } from "@/lib/source-presentation";

export function LibraryStatus({ notice }: { notice: SourceNotice }) {
  const libraryMutation = useLibraryMutation();
  const openSettings = useOpenSettings();

  const scanAgain = (command: Parameters<typeof libraryMutation.mutate>[0], scanning: boolean) => (
    <Button
      busy={scanning}
      disabled={libraryMutation.isPending}
      onClick={() => libraryMutation.mutate(command)}
      size="sm"
      type="button"
    >
      Scan again
    </Button>
  );

  const manageFolders = (variant: "ghost" | "secondary") => (
    <Button onClick={() => openSettings("folders")} size="sm" type="button" variant={variant}>
      Manage folders
    </Button>
  );

  if (libraryMutation.error) {
    return (
      <Notice role="alert" title={libraryMutation.error.message}>
        {manageFolders("ghost")}
      </Notice>
    );
  }

  switch (notice.kind) {
    case "issue":
      return (
        <Notice detail={notice.detail} title={notice.title}>
          {scanAgain({ kind: "rescan-source", sourceId: notice.sourceId }, notice.scanning)}
          {manageFolders("ghost")}
        </Notice>
      );
    case "off":
      return <Notice title={notice.title}>{manageFolders("secondary")}</Notice>;
    case "missing-files":
      return (
        <Notice detail={notice.detail} title={notice.title}>
          {scanAgain({ kind: "rescan-sources" }, notice.scanning)}
        </Notice>
      );
    case "none":
      return null;
  }
}

function Notice({
  children,
  detail,
  role,
  title,
}: {
  children: ReactNode;
  detail?: string | null;
  role?: "alert";
  title: string;
}) {
  return (
    <div
      className="flex min-w-0 items-baseline gap-1.5 pl-1"
      data-slot="library-notice"
      role={role}
    >
      <WarningIcon aria-hidden="true" className="size-3.5 shrink-0 self-center fill-warning" />
      <p className="flex min-w-0 items-baseline gap-2">
        <span className="max-w-full shrink-0 truncate text-body/[18px] text-primary">{title}</span>
        {detail && (
          <span className="truncate text-meta text-secondary" title={detail}>
            {detail}
          </span>
        )}
      </p>
      <div className="-my-1 flex shrink-0 items-center gap-1 self-center pl-1.5">{children}</div>
    </div>
  );
}
