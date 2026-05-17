import { cn } from "@/lib/utils";

interface AttendanceBadgeProps {
  percentage: number;
  showLabel?: boolean;
  size?: "sm" | "md";
}

export function AttendanceBadge({ percentage, showLabel = true, size = "md" }: AttendanceBadgeProps) {
  const getColor = (p: number) => {
    if (p >= 80) return { bar: "bg-green-500", text: "text-green-700", bg: "bg-green-100" };
    if (p >= 65) return { bar: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-100" };
    return { bar: "bg-red-500", text: "text-red-700", bg: "bg-red-100" };
  };

  const colors = getColor(percentage);

  // Handle case where percentage is 0 or undefined
  const displayPercentage = percentage || 0;
  const label = displayPercentage === 0 ? "N/A" : `${displayPercentage}%`;

  return (
    <div className={cn("flex items-center gap-2", size === "sm" ? "gap-1.5" : "gap-2")}>
      <div className={cn("rounded-full", size === "sm" ? "w-16 h-1.5" : "w-24 h-2", "bg-muted overflow-hidden")}>
        <div
          className={cn("h-full rounded-full transition-all", colors.bar)}
          style={{ width: displayPercentage === 0 ? "0%" : `${displayPercentage}%` }}
        />
      </div>
      {showLabel && (
        <span className={cn("text-xs font-semibold px-1.5 py-0.5 rounded-full", colors.bg, colors.text)}>
          {label}
        </span>
      )}
    </div>
  );
}

interface StatusDotProps {
  online: boolean;
}

export function StatusDot({ online }: StatusDotProps) {
  return (
    <span className={cn(
      "inline-block w-2 h-2 rounded-full",
      online ? "bg-green-500 animate-pulse-dot" : "bg-muted-foreground/40"
    )} />
  );
}
