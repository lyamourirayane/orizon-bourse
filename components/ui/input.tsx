import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-input bg-background px-4 py-1 text-base tabular transition-colors",
        "placeholder:text-muted-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium",
        "focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 focus-visible:ring-offset-0",
        "disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-negative",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
