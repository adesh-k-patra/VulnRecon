import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { TrendingUp, TrendingDown, Calendar, MoreHorizontal } from "lucide-react";
import { useState, useEffect } from "react";

const threatData = [
  { month: 'Jan', critical: 23, high: 45, medium: 78, low: 34, total: 180 },
  { month: 'Feb', critical: 18, high: 52, medium: 82, low: 28, total: 180 },
  { month: 'Mar', critical: 31, high: 38, medium: 69, low: 41, total: 179 },
  { month: 'Apr', critical: 15, high: 47, medium: 91, low: 39, total: 192 },
  { month: 'May', critical: 28, high: 41, medium: 73, low: 33, total: 175 },
  { month: 'Jun', critical: 22, high: 39, medium: 86, low: 37, total: 184 }
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const total = payload.reduce((sum: number, entry: any) => sum + entry.value, 0);
    
    return (
      <div className="bg-card/95 backdrop-blur-md border border-border/50 rounded-xl p-4 shadow-2xl min-w-max animate-scale-in">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-primary" />
          <p className="font-semibold text-sm">{label} 2024</p>
        </div>
        <div className="space-y-2">
          {payload.reverse().map((entry: any, index: number) => (
            <div key={index} className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full shadow-sm" 
                  style={{ backgroundColor: entry.color }}
                />
                <span className="text-xs font-medium capitalize">{entry.dataKey}</span>
              </div>
              <span className="text-xs font-bold" style={{ color: entry.color }}>
                {entry.value}
              </span>
            </div>
          ))}
          <div className="border-t border-border/50 pt-2 mt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Threats</span>
              <span className="text-xs font-bold text-foreground">{total}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const CustomLegend = ({ payload }: any) => {
  return (
    <div className="flex justify-center gap-6 mt-4">
      {payload?.map((entry: any, index: number) => (
        <div key={index} className="flex items-center gap-2 group cursor-pointer">
          <div 
            className="w-3 h-3 rounded-full transition-all duration-200 group-hover:scale-110" 
            style={{ backgroundColor: entry.color, boxShadow: `0 0 10px ${entry.color}40` }}
          />
          <span className="text-sm font-medium capitalize text-muted-foreground group-hover:text-foreground transition-colors">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export const EnhancedThreatChart = () => {
  const [animationKey, setAnimationKey] = useState(0);
  const [selectedTimeframe, setSelectedTimeframe] = useState("6M");

  useEffect(() => {
    const interval = setInterval(() => {
      setAnimationKey(prev => prev + 1);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Calculate trend
  const currentTotal = threatData[threatData.length - 1].total;
  const previousTotal = threatData[threatData.length - 2].total;
  const trendPercentage = ((currentTotal - previousTotal) / previousTotal * 100).toFixed(1);
  const isIncreasing = currentTotal > previousTotal;

  return (
    <Card className="p-6 animate-fade-in border-0 bg-gradient-to-br from-background via-muted/5 to-background shadow-xl">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h3 className="text-xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Threat Trends Over Time
            </h3>
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${
                isIncreasing ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'
              }`}>
                {isIncreasing ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                <span>{Math.abs(parseFloat(trendPercentage))}% {isIncreasing ? 'increase' : 'decrease'}</span>
              </div>
              <span className="text-xs text-muted-foreground">vs last month</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
              {['3M', '6M', '1Y'].map((period) => (
                <Button
                  key={period}
                  variant={selectedTimeframe === period ? "default" : "ghost"}
                  size="sm"
                  className="h-7 px-3 text-xs"
                  onClick={() => setSelectedTimeframe(period)}
                >
                  {period}
                </Button>
              ))}
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Chart */}
        <div className="h-80 relative">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-muted/10 rounded-lg" />
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              key={animationKey}
              data={threatData}
              margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
            >
              <defs>
                <linearGradient id="criticalGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--critical))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--critical))" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="highGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--warning))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--warning))" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="mediumGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--info))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--info))" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="lowGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              
              <CartesianGrid 
                strokeDasharray="3 3" 
                stroke="hsl(var(--border))" 
                strokeOpacity={0.3}
              />
              
              <XAxis 
                dataKey="month" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                className="text-xs"
              />
              
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                className="text-xs"
              />
              
              <Tooltip content={<CustomTooltip />} />
              <Legend content={<CustomLegend />} />
              
              <Area
                type="monotone"
                dataKey="low"
                stackId="1"
                stroke="hsl(var(--success))"
                strokeWidth={2}
                fill="url(#lowGradient)"
                animationDuration={1500}
                animationBegin={0}
              />
              <Area
                type="monotone"
                dataKey="medium"
                stackId="1"
                stroke="hsl(var(--info))"
                strokeWidth={2}
                fill="url(#mediumGradient)"
                animationDuration={1500}
                animationBegin={300}
              />
              <Area
                type="monotone"
                dataKey="high"
                stackId="1"
                stroke="hsl(var(--warning))"
                strokeWidth={2}
                fill="url(#highGradient)"
                animationDuration={1500}
                animationBegin={600}
              />
              <Area
                type="monotone"
                dataKey="critical"
                stackId="1"
                stroke="hsl(var(--critical))"
                strokeWidth={2}
                fill="url(#criticalGradient)"
                animationDuration={1500}
                animationBegin={900}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-4 gap-4 pt-4 border-t border-border/50">
          <div className="text-center space-y-1">
            <div className="text-2xl font-bold text-critical">{threatData[threatData.length - 1].critical}</div>
            <div className="text-xs text-muted-foreground">Critical</div>
          </div>
          <div className="text-center space-y-1">
            <div className="text-2xl font-bold text-warning">{threatData[threatData.length - 1].high}</div>
            <div className="text-xs text-muted-foreground">High</div>
          </div>
          <div className="text-center space-y-1">
            <div className="text-2xl font-bold text-info">{threatData[threatData.length - 1].medium}</div>
            <div className="text-xs text-muted-foreground">Medium</div>
          </div>
          <div className="text-center space-y-1">
            <div className="text-2xl font-bold text-success">{threatData[threatData.length - 1].low}</div>
            <div className="text-xs text-muted-foreground">Low</div>
          </div>
        </div>
      </div>
    </Card>
  );
};