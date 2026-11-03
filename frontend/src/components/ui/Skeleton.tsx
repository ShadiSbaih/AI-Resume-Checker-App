import { cn } from "@/lib/utils";
import type { ComponentPropsWithoutRef } from "react";

export function Skeleton({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-full bg-[var(--surface-2)]",
        className
      )}
      {...props}
    />
  );
}
