import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EmptyTrackList({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 pt-18" data-slot="empty-track-list">
      <div className="flex flex-col items-center gap-1 text-center">
        <h2 className="text-heading font-semibold text-primary">{title}</h2>
        <p className="text-body/4.5 text-secondary">{children}</p>
      </div>
      <Link className={cn(buttonVariants({ variant: "secondary" }), "h-7")} to="/">
        Browse tracks
      </Link>
    </div>
  );
}
