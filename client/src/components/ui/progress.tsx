import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value = 0, ...props }, ref) => {
  const normalizedValue = Math.min(100, Math.max(0, value ?? 0));

  return (
    <ProgressPrimitive.Root
      ref={ref}
      className={cn(
        "relative h-6 w-full overflow-hidden rounded-full bg-gray-200 text-black",
        className
      )}
      {...props}
    >
      {/* Progress bar indicator */}
      <ProgressPrimitive.Indicator
        className="h-full bg-cyan-500 transition-all"
        style={{ width: `${normalizedValue}%` }}
      />

      {/* Optional percentage display */}
      <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-black">
        {normalizedValue.toFixed(2)}% {/* <--- CHANGE IS HERE */}
      </span>
    </ProgressPrimitive.Root>
  );
});

Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };