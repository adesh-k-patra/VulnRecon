import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: string;
  trend?: "up" | "down" | "neutral";
  variant?: "default" | "critical" | "warning" | "success" | "info";
  className?: string;
}

export const MetricCard = ({ 
  title, 
  value, 
  change, 
  trend = "neutral",
  variant = "default",
  className 
}: MetricCardProps) => {
  const variantStyles = {
    default: "border-border",
    critical: "border-critical/50 bg-critical/5",
    warning: "border-warning/50 bg-warning/5",
    success: "border-success/50 bg-success/5",
    info: "border-info/50 bg-info/5"
  };

  const valueStyles = {
    default: "text-foreground",
    critical: "text-critical",
    warning: "text-warning",
    success: "text-success",
    info: "text-info"
  };

  return (
    <Card className={cn(
      "p-6 transition-all duration-200 hover:shadow-lg hover:shadow-primary/10",
      variantStyles[variant],
      className
    )}>
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <div className="flex items-end gap-2">
          <span className={cn("text-3xl font-bold", valueStyles[variant])}>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </span>
          {change && (
            <span className={cn(
              "text-sm font-medium pb-1",
              trend === "up" ? "text-success" : 
              trend === "down" ? "text-critical" : 
              "text-muted-foreground"
            )}>
              {trend === "up" ? "↗" : trend === "down" ? "↘" : ""} {change}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
};