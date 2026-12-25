// shadcn/ui Button, adapted for the Epictetus token set.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        default: "primary",
        ghost: "ghost",
        outline: "outline-button",
      },
      size: { default: "px-3 h-9", icon: "size-8 shrink-0" },
    },
    defaultVariants: { variant: "ghost", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}
