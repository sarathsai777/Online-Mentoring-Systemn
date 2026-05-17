import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  variant?: "teal" | "blue" | "amber" | "purple" | "red" | "neutral";
  trend?: { value: number; label: string };
}

const variantMap = {
  teal: "stat-card-teal",
  blue: "stat-card-blue",
  amber: "stat-card-amber",
  purple: "stat-card-purple",
  red: "stat-card-red",
  neutral: "bg-card text-card-foreground border border-border",
};

export function StatCard({ title, value, subtitle, icon: Icon, variant = "teal", trend }: StatCardProps) {
  const isColored = variant !== "neutral";

  return (
    <div className={cn(
      "rounded-xl p-5 flex items-start justify-between transition-all duration-200 hover:scale-[1.02] cursor-default",
      variantMap[variant],
      !isColored && "shadow-card hover:shadow-card-hover"
    )}>
      <div>
        <p className={cn(
          "text-sm font-medium mb-1",
          isColored ? "text-white/80" : "text-muted-foreground"
        )}>{title}</p>
        <p className={cn(
          "text-3xl font-bold leading-none",
          isColored ? "text-white" : "text-foreground"
        )}>{value}</p>
        {subtitle && (
          <p className={cn(
            "text-xs mt-1.5",
            isColored ? "text-white/70" : "text-muted-foreground"
          )}>{subtitle}</p>
        )}
        {trend && (
          <div className={cn(
            "flex items-center gap-1 mt-2 text-xs font-medium",
            isColored ? "text-white/80" : trend.value >= 0 ? "text-green-600" : "text-red-500"
          )}>
            <span>{trend.value >= 0 ? "↑" : "↓"} {Math.abs(trend.value)}%</span>
            <span className={isColored ? "text-white/60" : "text-muted-foreground"}>{trend.label}</span>
          </div>
        )}
      </div>
      <div className={cn(
        "p-3 rounded-xl",
        isColored ? "bg-white/20" : "bg-primary/10"
      )}>
        <Icon size={22} className={isColored ? "text-white" : "text-primary"} />
      </div>
    </div>
  );
}
