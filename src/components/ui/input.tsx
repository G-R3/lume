import { Input as InputPrimitive } from "@base-ui/react/input";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-md bg-raised-selected px-2.5 text-body text-primary caret-accent inset-ring inset-ring-separator placeholder:text-secondary hover:not-disabled:bg-overlay-selected aria-invalid:inset-ring-danger disabled:cursor-not-allowed disabled:text-secondary disabled:opacity-disabled",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
