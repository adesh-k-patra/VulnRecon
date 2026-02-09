import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const domains = [
  { name: "Web Apps", count: 342, risk: "high", angle: 0 },
  { name: "API Endpoints", count: 156, risk: "medium", angle: 45 },
  { name: "DNS Records", count: 89, risk: "low", angle: 90 },
  { name: "SSL Certificates", count: 234, risk: "medium", angle: 135 },
  { name: "Cloud Assets", count: 67, risk: "high", angle: 180 },
  { name: "Open Ports", count: 445, risk: "critical", angle: 225 },
  { name: "Subdomains", count: 1287, risk: "medium", angle: 270 },
  { name: "Email Servers", count: 23, risk: "low", angle: 315 }
];

const riskColors = {
  critical: "bg-critical",
  high: "bg-warning",
  medium: "bg-info",
  low: "bg-success"
};

export const AttackSurfaceMap = () => {
  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Attack Surface Map</h3>
          <Badge variant="outline" className="text-muted-foreground">
            Live Monitoring
          </Badge>
        </div>
        
        <div className="relative h-80 flex items-center justify-center">
          {/* Central hub */}
          <div className="absolute w-16 h-16 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-primary animate-pulse" />
          </div>
          
          {/* Orbiting domains */}
          {domains.map((domain, index) => {
            const radius = 120;
            const x = Math.cos((domain.angle * Math.PI) / 180) * radius;
            const y = Math.sin((domain.angle * Math.PI) / 180) * radius;
            
            return (
              <div
                key={domain.name}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                style={{
                  left: `calc(50% + ${x}px)`,
                  top: `calc(50% + ${y}px)`
                }}
              >
                {/* Connection line */}
                <div 
                  className="absolute w-px bg-border opacity-30"
                  style={{
                    height: `${radius}px`,
                    transform: `rotate(${domain.angle + 180}deg)`,
                    transformOrigin: 'bottom center',
                    left: '50%',
                    top: '50%'
                  }}
                />
                
                {/* Domain node */}
                <div className={`w-4 h-4 rounded-full ${riskColors[domain.risk as keyof typeof riskColors]} transition-all duration-200 group-hover:scale-150`} />
                
                {/* Tooltip */}
                <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10">
                  <div className="bg-card border border-border rounded-md p-3 shadow-lg min-w-max">
                    <div className="text-sm font-medium">{domain.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {domain.count.toLocaleString()} assets
                    </div>
                    <div className="text-xs">
                      Risk: <span className={`font-medium ${
                        domain.risk === 'critical' ? 'text-critical' :
                        domain.risk === 'high' ? 'text-warning' :
                        domain.risk === 'medium' ? 'text-info' :
                        'text-success'
                      }`}>{domain.risk}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-critical" />
            <span>Critical Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-warning" />
            <span>High Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-info" />
            <span>Medium Risk</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-success" />
            <span>Low Risk</span>
          </div>
        </div>
      </div>
    </Card>
  );
};