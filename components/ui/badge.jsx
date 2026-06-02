import * as React from "react"
import { cva } from "class-variance-authority";
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-apple-red/10 text-apple-red border-apple-red/20 focus-visible:ring-apple-red/20 dark:bg-apple-red/20 dark:focus-visible:ring-apple-red/40 [a]:hover:bg-apple-red/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
        success:
          "bg-apple-green/10 text-apple-green border-apple-green/20 dark:bg-apple-green/20",
        warning:
          "bg-apple-yellow/10 text-apple-yellow border-apple-yellow/20 dark:bg-apple-yellow/20",
        info:
          "bg-apple-blue/10 text-apple-blue border-apple-blue/20 dark:bg-apple-blue/20",
        review:
          "bg-apple-purple/10 text-apple-purple border-apple-purple/20 dark:bg-apple-purple/20",
        processing:
          "bg-apple-orange/10 text-apple-orange border-apple-orange/20 dark:bg-apple-orange/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props} />
  );
}

export { Badge, badgeVariants }
