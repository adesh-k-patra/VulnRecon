import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Bell, Settings, Search, Filter } from "lucide-react"
import { Input } from "@/components/ui/input"
import { ThemeToggle } from "@/features/easmV2/components/theme/ThemeToggle"
import { useNavigate, useLocation } from "react-router-dom"

export const Header = ({ headerData }) => {
  console.log("Header data later")
  console.log(headerData)

  const navigate = useNavigate()
  const location = useLocation()

  const navigationItems = [
    {
      label: "Discovery",
      path: "/easmV2/dashboard",
      count: headerData.discovery,
    },
    { label: "Scan", path: "/easmV2/scan", count: headerData.scan },
    {
      label: "Assessment",
      path: "/easmV2/assessment",
      count: headerData.assessment,
    },
    {
      label: "Vulnerabilities",
      path: "/easmV2/vulnerabilities",
      count: headerData.vulnerabilities,
    },
    { label: "Remediation", path: "/easmV2/remediation", count: 567 },
  ]

  return (
    <div className="border-b border-border bg-card/50 backdrop-blur-sm animate-fade-in">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between">
          <nav className="flex items-center gap-6">
            {navigationItems.map((item) => {
              const isActive = location.pathname === item.path
              return (
                <div key={item.label} className="flex items-center gap-2">
                  <span
                    className={`font-medium ${
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    } cursor-pointer transition-colors`}
                    onClick={() => navigate(item.path)}
                  >
                    {item.label}
                  </span>
                  <Badge
                    variant={isActive ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {item.count.toLocaleString()}
                  </Badge>
                </div>
              )
            })}
          </nav>

          {/* Search and Actions */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search assets, vulnerabilities..."
                className="pl-10 w-80"
              />
            </div>
            <Button variant="outline" size="icon">
              <Filter className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="icon" className="relative">
              <Bell className="w-4 h-4" />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-critical rounded-full flex items-center justify-center">
                <span className="text-[10px] text-critical-foreground font-bold">
                  3
                </span>
              </div>
            </Button>
            <ThemeToggle />
            <Button variant="outline" size="icon">
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
