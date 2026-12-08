import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const pressScale = "motion-safe:active:not-data-disabled:scale-96";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-transform duration-150 ease-out select-none data-disabled:cursor-default data-disabled:not-aria-busy:opacity-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-inverse font-semibold text-inverse hover:not-data-disabled:bg-inverse-hover active:not-data-disabled:bg-inverse-pressed",
        secondary:
          "bg-control text-primary ring-[0.5px] ring-separator hover:not-data-disabled:bg-control-hover active:not-data-disabled:bg-control-pressed",
        ghost:
          "text-secondary hover:not-data-disabled:bg-control focus-visible:-outline-offset-1 active:not-data-disabled:bg-control-pressed aria-pressed:text-primary data-popup-open:bg-selected data-popup-open:text-primary",
        toolbar:
          "text-secondary hover:not-data-disabled:bg-control focus-visible:-outline-offset-1 active:not-data-disabled:bg-control-pressed aria-expanded:bg-selected aria-expanded:hover:not-data-disabled:bg-selected aria-pressed:bg-selected aria-pressed:hover:not-data-disabled:bg-selected aria-[current=page]:bg-selected aria-[current=page]:text-primary aria-[current=page]:hover:not-data-disabled:bg-selected data-popup-open:bg-selected data-popup-open:text-primary",
        danger:
          "bg-danger font-semibold text-[#fff] hover:not-data-disabled:bg-danger-hover active:not-data-disabled:bg-danger-pressed",
        "row-action":
          "text-secondary hover:not-data-disabled:bg-selected hover:not-data-disabled:text-primary focus-visible:-outline-offset-1 data-popup-open:bg-selected data-popup-open:text-primary",
      },
      size: {
        default:
          "h-7 gap-1.5 rounded-md px-3 text-body has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 has-data-[slot=kbd]:gap-2 has-data-[slot=kbd]:pr-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        compact:
          "h-7 gap-1.5 rounded-md px-2 text-body has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-6 gap-1.5 rounded-sm px-2 text-meta has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
        icon: "size-7 rounded-md",
        "icon-compact": "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-6 rounded-sm",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "default",
    },
  },
);

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    busy?: boolean;
    static?: boolean;
  };

function Button({
  busy = false,
  children,
  className,
  disabled,
  focusableWhenDisabled,
  size = "default",
  static: isStatic = false,
  variant = "secondary",
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      aria-busy={busy || undefined}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), !isStatic && pressScale, className)}
      disabled={disabled || busy}
      focusableWhenDisabled={focusableWhenDisabled ?? busy}
      {...props}
    >
      {busy && (
        <CircleNotchIcon aria-hidden="true" className="animate-spin" data-icon="inline-start" />
      )}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
