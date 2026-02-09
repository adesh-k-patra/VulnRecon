import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect } from "react";
import { Shield, Globe, Server, Key, Cloud, Wifi, Database, Mail } from "lucide-react";

const domains = [
  { 
    name: "Web Applications", 
    count: 342, 
    risk: "high", 
    icon: Globe,
    category: "web",
    connections: ["api", "ssl"]
  },
  { 
    name: "API Endpoints", 
    count: 156, 
    risk: "medium", 
    icon: Server,
    category: "api",
    connections: ["web", "cloud"]
  },
  { 
    name: "DNS Records", 
    count: 89, 
    risk: "low", 
    icon: Database,
    category: "dns",
    connections: ["ssl", "email"]
  },
  { 
    name: "SSL Certificates", 
    count: 234, 
    risk: "medium", 
    icon: Key,
    category: "ssl",
    connections: ["web", "cloud"]
  },
  { 
    name: "Cloud Infrastructure", 
    count: 67, 
    risk: "high", 
    icon: Cloud,
    category: "cloud",
    connections: ["api", "ports"]
  },
  { 
    name: "Network Ports", 
    count: 445, 
    risk: "critical", 
    icon: Wifi,
    category: "ports",
    connections: ["cloud", "dns"]
  },
  { 
    name: "Email Systems", 
    count: 23, 
    risk: "low", 
    icon: Mail,
    category: "email",
    connections: ["dns", "ssl"]
  }
];

const riskColors = {
  critical: "hsl(var(--critical))",
  high: "hsl(var(--warning))", 
  medium: "hsl(var(--info))",
  low: "hsl(var(--success))"
};

export const EnhancedAttackSurfaceMap = () => {
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [scanningActive, setScanningActive] = useState(true);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    const scanInterval = setInterval(() => {
      setScanningActive(prev => !prev);
    }, 4000);
    
    const rotationInterval = setInterval(() => {
      setRotation(prev => prev + 0.5);
    }, 100);
    
    return () => {
      clearInterval(scanInterval);
      clearInterval(rotationInterval);
    };
  }, []);

  const getNodePosition = (index: number, total: number, radius: number) => {
    const angle = (index * 2 * Math.PI) / total + (rotation * Math.PI / 180);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    return { x, y, angle };
  };

  return (
    <Card className="p-6 animate-fade-in border-0 bg-gradient-to-br from-background via-muted/5 to-background shadow-2xl">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Attack Surface Map
            </h3>
            <p className="text-sm text-muted-foreground mt-1">Real-time asset discovery and risk analysis</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full transition-all duration-300 ${scanningActive ? 'bg-success animate-pulse shadow-lg shadow-success/50' : 'bg-muted/50'}`} />
            <Badge variant="outline" className={`text-xs font-medium transition-all duration-300 ${scanningActive ? 'border-success/50 text-success bg-success/10' : 'border-muted text-muted-foreground'}`}>
              {scanningActive ? 'Live Scanning' : 'Monitoring'}
            </Badge>
          </div>
        </div>
        
        <div className="relative h-[500px] flex items-center justify-center bg-gradient-to-br from-primary/5 via-transparent to-muted/10 rounded-xl overflow-hidden border border-border/50">
          {/* Animated background particles */}
          <div className="absolute inset-0 overflow-hidden">
            {[...Array(20)].map((_, i) => (
              <div
                key={i}
                className="absolute w-1 h-1 bg-primary/20 rounded-full animate-pulse"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 3}s`,
                  animationDuration: `${2 + Math.random() * 3}s`
                }}
              />
            ))}
          </div>

          {/* Central hub with enhanced glow */}
          <div className="absolute flex items-center justify-center">
            <div className={`w-24 h-24 rounded-full border-2 border-primary/30 flex items-center justify-center transition-all duration-1000 ${scanningActive ? 'bg-primary/10 shadow-2xl shadow-primary/30' : 'bg-muted/20'}`}>
              <div className={`w-16 h-16 rounded-full border border-primary/50 flex items-center justify-center transition-all duration-500 ${scanningActive ? 'bg-primary/20' : 'bg-muted/10'}`}>
                <Shield className={`w-8 h-8 transition-all duration-300 ${scanningActive ? 'text-primary animate-pulse' : 'text-muted-foreground'}`} />
              </div>
            </div>
            {/* Scanning rings */}
            {scanningActive && (
              <>
                <div className="absolute w-32 h-32 rounded-full border border-primary/20 animate-ping" />
                <div className="absolute w-40 h-40 rounded-full border border-primary/10 animate-ping" style={{ animationDelay: '0.5s' }} />
              </>
            )}
          </div>
          
          {/* Dynamic connection lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <linearGradient id="connectionGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.6" />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            {domains.map((domain, index) => {
              const position = getNodePosition(index, domains.length, 180);
              const centerX = 250;
              const centerY = 250;
              const isConnected = hoveredNode === index;
              
              return (
                <g key={`connection-${index}`}>
                  <line
                    x1={centerX}
                    y1={centerY}
                    x2={centerX + position.x}
                    y2={centerY + position.y}
                    stroke="url(#connectionGradient)"
                    strokeWidth={isConnected ? "3" : "1"}
                    strokeOpacity={isConnected ? 0.8 : 0.3}
                    strokeDasharray={scanningActive ? "5,5" : "none"}
                    className="transition-all duration-300"
                  >
                    {scanningActive && (
                      <animate
                        attributeName="stroke-dashoffset"
                        values="0;10"
                        dur="2s"
                        repeatCount="indefinite"
                      />
                    )}
                  </line>
                </g>
              );
            })}
          </svg>
          
          {/* Asset nodes with enhanced design */}
          {domains.map((domain, index) => {
            const position = getNodePosition(index, domains.length, 180);
            const isHovered = hoveredNode === index;
            const IconComponent = domain.icon;
            const riskColor = riskColors[domain.risk as keyof typeof riskColors];
            
            return (
              <div
                key={domain.name}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                style={{
                  left: `calc(50% + ${position.x}px)`,
                  top: `calc(50% + ${position.y}px)`,
                }}
                onMouseEnter={() => setHoveredNode(index)}
                onMouseLeave={() => setHoveredNode(null)}
              >
                {/* Glow effect */}
                <div 
                  className={`absolute inset-0 rounded-full transition-all duration-500 ${
                    isHovered ? 'animate-ping' : ''
                  }`}
                  style={{
                    width: '80px',
                    height: '80px',
                    backgroundColor: riskColor,
                    opacity: isHovered ? 0.3 : 0,
                    transform: 'translate(-50%, -50%)'
                  }}
                />
                
                {/* Main node */}
                <div 
                  className={`w-16 h-16 rounded-full transition-all duration-300 flex items-center justify-center backdrop-blur-sm border-2 ${
                    isHovered ? 'scale-110 shadow-2xl' : 'scale-100'
                  }`}
                  style={{
                    backgroundColor: `${riskColor}20`,
                    borderColor: riskColor,
                    boxShadow: isHovered ? `0 0 30px ${riskColor}60` : `0 0 15px ${riskColor}30`
                  }}
                >
                  <IconComponent 
                    className="w-7 h-7 transition-all duration-300" 
                    style={{ color: riskColor }}
                  />
                </div>
                
                {/* Enhanced tooltip */}
                <div className={`absolute bottom-20 left-1/2 transform -translate-x-1/2 transition-all duration-300 z-20 ${
                  isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
                }`}>
                  <div className="bg-card/95 backdrop-blur-md border border-border/50 rounded-xl p-4 shadow-2xl min-w-max">
                    <div className="flex items-center gap-2 mb-2">
                      <IconComponent className="w-4 h-4" style={{ color: riskColor }} />
                      <div className="text-sm font-bold text-foreground">{domain.name}</div>
                    </div>
                    <div className="text-xs text-muted-foreground mb-3">
                      {domain.count.toLocaleString()} assets discovered
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: riskColor }}
                        />
                        <span className="text-xs font-medium capitalize" style={{ color: riskColor }}>
                          {domain.risk} Risk
                        </span>
                      </div>
                      <Badge variant="outline" className="text-xs" style={{ borderColor: riskColor, color: riskColor }}>
                        Active
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Modern legend with gradients */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(riskColors).map(([risk, color]) => (
            <div key={risk} className="flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-gradient-to-r from-transparent to-muted/20 hover:from-muted/10 hover:to-muted/30 transition-all duration-200">
              <div 
                className="w-3 h-3 rounded-full shadow-sm" 
                style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}40` }}
              />
              <span className="text-sm font-medium capitalize">{risk} Risk</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
};