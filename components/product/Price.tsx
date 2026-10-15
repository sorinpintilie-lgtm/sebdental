import { formatLei } from "@/lib/shop";
import { cn } from "@/lib/utils";

export function Price({ value, className, size = "md" }: { value: number | null; className?: string; size?: "sm" | "md" | "lg" }) {
  if (value == null) {
    return <span className={cn("text-sm font-medium text-muted-foreground", className)}>Preț la cerere</span>;
  }
  const cls = size === "lg" ? "text-3xl" : size === "sm" ? "text-sm" : "text-lg";
  return <span className={cn("font-semibold tabular-nums tracking-tight", cls, className)}>{formatLei(value)}</span>;
}
