import React from "react";

interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Spinner({ className, ...props }: SpinnerProps) {
  return (
    <div
      className={`animate-spin rounded-full border-4 border-gray-200 border-t-blue-600 h-8 w-8 ${className || ""}`}
      {...props}
    />
  );
} 