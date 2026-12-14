import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";

export function EmptyTrackList({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 pt-18" data-slot="empty-track-list">
      <div className="flex flex-col items-center gap-1 text-center">
        <h2 className="text-heading font-semibold text-primary">{title}</h2>
        <p className="text-body/4.5 text-secondary">{children}</p>
      </div>
      <Link className={buttonVariants({ variant: "secondary" })} to="/">
        Browse tracks
      </Link>
    </div>
  );
}
