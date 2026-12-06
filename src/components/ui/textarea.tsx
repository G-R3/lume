import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field-sizing-content block min-h-18 w-full min-w-0 resize-none rounded-md bg-raised-selected px-2.5 py-2 text-copy text-primary caret-accent inset-ring inset-ring-separator placeholder:text-secondary hover:not-disabled:bg-overlay-selected aria-invalid:inset-ring-danger disabled:cursor-not-allowed disabled:text-secondary disabled:opacity-disabled",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
