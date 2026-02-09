import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Header } from "@/features/easmV2/components/dashboard/Header"
import { useNavigate } from "react-router-dom"
import {
  Zap,
  Shield,
  Search,
  Settings,
  CheckCircle2,
  Clock,
  Info,
  Calendar,
  Trash2,
  Eye,
  RotateCcw,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import axios from "axios"
import api, { RecentScanEntry, ScanHistoryEntry } from "../api/api"

type ScanHistory = {
  id: string
  domain: string
  scanType: string
  timestamp: string
  status: string
  findings: number
}

const scanConfigurations = [
  {
    id: "quick",
    name: "Quick Scan",
    duration: "2-5 minutes",
    description: "Fast reconnaissance and basic subdomain enumeration",
    icon: Zap,
    color: "bg-success",
    recommended: false,
    includes: ["Subdomain Discovery", "Basic Port Scan", "DNS Analysis"],
  },
  {
    id: "standard",
    name: "Standard Scan",
    duration: "10-20 minutes",
    description: "Balanced approach with comprehensive security assessment",
    icon: Shield,
    color: "bg-primary",
    recommended: true,
    includes: [
      "Full Subdomain Discovery",
      "Port & Service Detection",
      "SSL/TLS Analysis",
      "Basic Vulnerability Scan",
    ],
  },
  {
    id: "comprehensive",
    name: "Comprehensive Scan",
    duration: "30-60 minutes",
    description: "Deep analysis with advanced vulnerability detection",
    icon: Search,
    color: "bg-info",
    recommended: false,
    includes: [
      "Extensive Subdomain Discovery",
      "Full Port Scan",
      "Advanced Vulnerability Assessment",
      "Technology Stack Analysis",
      "Security Headers Analysis",
    ],
  },
  {
    id: "custom",
    name: "Custom Scan",
    duration: "Variable",
    description: "Configure your own scan parameters and modules",
    icon: Settings,
    color: "bg-muted",
    recommended: false,
    includes: [
      "User-Defined Scope",
      "Custom Module Selection",
      "Flexible Timing",
      "Advanced Configuration",
    ],
  },
]

const Toaster = ({
  message,
  onClose,
}: {
  message: string
  onClose: () => void
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose()
    }, 5000) // Show for 5 seconds

    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-top-2 duration-300">
      <div className="bg-destructive text-destructive-foreground px-4 py-3 rounded-lg shadow-lg border border-destructive/20 flex items-center gap-2 max-w-sm">
        <Info className="w-4 h-4 flex-shrink-0" />
        <p className="text-sm font-medium flex-1">{message}</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="h-6 w-6 p-0 hover:bg-destructive-foreground/20"
        >
          <X className="w-3 h-3" />
        </Button>
      </div>
    </div>
  )
}

const CompletionDialog = ({
  isOpen,
  domainName,
  onClose,
  onShowResults,
  scanId,
}: {
  isOpen: boolean
  domainName: string
  onClose: () => void
  onShowResults: (scanId: string) => void
  scanId: string | null
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card p-6 rounded-lg shadow-lg border border-border max-w-md w-full mx-4">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6 text-success" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">
              Scan Completed Successfully
            </h3>
            <p className="text-sm text-muted-foreground mt-2">
              Your scan of <span className="font-medium">{domainName}</span> has
              been completed successfully.
            </p>
          </div>
          <div className="flex gap-3 pt-4">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Close
            </Button>
            <Button
              onClick={() => {
                onShowResults(scanId || "")
              }}
              className="flex-1"
              disabled={!scanId}
            >
              <Eye className="w-4 h-4 mr-2" />
              View Results
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Scan() {
  const [selectedScan, setSelectedScan] = useState("standard")
  const [targetDomain, setTargetDomain] = useState("")
  const [isScanning, setIsScanning] = useState(false)
  const [completedScanID, setCompletedScanID] = useState(null)
  const [scanProgress, setScanProgress] = useState(0)
  const [errorMessage, setErrorMessage] = useState("")
  const [showToaster, setShowToaster] = useState(false)
  const [scanHistory, setScanHistory] = useState<RecentScanEntry[]>([])
  const [showCompletionDialog, setShowCompletionDialog] = useState(false)
  console.log(scanHistory)
  const pollingIntervalRef = useRef<number | null>(null)

  const pollScanStatus = async (targetDomain: string) => {
    try {
      console.log("inside poll scan status")
      const data = await api.getScanStatus(targetDomain)
      console.log(data)
      setScanProgress(data.progress)

      if (data.status === "completed") {
        clearInterval(pollingIntervalRef.current!)
        setIsScanning(false)
        setCompletedScanID()
        setShowCompletionDialog(true)
        fetchScanHistory()
      } else if (data.status === "error") {
        clearInterval(pollingIntervalRef.current!)
        setIsScanning(false)
        setErrorMessage(
          data.message || `Scan ${data.status} for ${targetDomain}.`
        )
      } else if (data.status === "paused") {
        setErrorMessage(data.message || `Scan for ${targetDomain} is paused.`)
      }
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        if (error.response.status === 404) {
          console.warn(
            "Scan state not found yet for domain, continuing to poll..."
          )
          return
        }
        setErrorMessage(
          error.response.data.error ||
            `Failed to get scan status: ${error.response.statusText}`
        )
      } else {
        setErrorMessage(
          `Failed to get scan status: ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      }
      console.error("Error polling scan status:", error)
      clearInterval(pollingIntervalRef.current!)
      setIsScanning(false)
    }
  }

  const handleScan = async () => {
    if (!targetDomain) {
      setErrorMessage("Please enter a domain to scan.")
      return
    }

    setIsScanning(true)
    setScanProgress(0)
    setErrorMessage("")
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
    }

    try {
      await api.startScan(targetDomain, selectedScan)

      console.log("Scan initiated successfully")

      pollingIntervalRef.current = window.setInterval(
        () => pollScanStatus(targetDomain),
        20000
      )
    } catch (error) {
      console.error("Error starting scan:", error)
      setIsScanning(false)
      if (axios.isAxiosError(error) && error.response) {
        setErrorMessage(
          error.response.data.error ||
            `Error starting scan: ${error.response.statusText}`
        )
      } else {
        setErrorMessage(
          `Error starting scan: ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      }
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
    }
  }

  const handleStartNewScan = () => {
    setIsScanning(false)
    setScanProgress(0)
    setErrorMessage("")
    setShowToaster(false)
    setTargetDomain("")
    setSelectedScan("standard")
    setShowCompletionDialog(false)
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
    }
  }

  const handleCloseToaster = () => {
    setShowToaster(false)
    setErrorMessage("")
  }

  const handleCloseCompletionDialog = () => {
    setShowCompletionDialog(false)
    setTargetDomain("")
    setSelectedScan("standard")
  }

  const fetchScanHistory = async () => {
    try {
      const response: RecentScanEntry[] = await api.getAllScans()
      setScanHistory(response)
    } catch (error) {
      setErrorMessage(
        `Error fetching scan history: ${
          error instanceof Error ? error.message : String(error)
        }`
      )
    }
  }

  // Show toaster when error message changes
  useEffect(() => {
    if (errorMessage) {
      setShowToaster(true)
    }
  }, [errorMessage])

  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
    }
  }, [])

  useEffect(() => {
    fetchScanHistory()
  }, [])

  const navigate = useNavigate()

  const handleDeleteScan = (scanId: string) => {
    console.log("Deleting scan:", scanId)
    // Handle scan deletion
  }

  const handleViewResults = (scanId: string) => {
    navigate(`/easmV2/scan/${scanId}/results`)
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Toaster */}
      {showToaster && errorMessage && (
        <Toaster message={errorMessage} onClose={handleCloseToaster} />
      )}

      {/* Completion Dialog */}
      <CompletionDialog
        isOpen={showCompletionDialog}
        domainName={targetDomain}
        onClose={handleCloseCompletionDialog}
        onShowResults={handleViewResults}
        scanId={completedScanID}
      />

      <div className="flex items-center justify-center py-8">
        <div className="w-full max-w-5xl mx-auto p-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
            {/* Left Column - Target Configuration and Recent Scans */}
            <div className="lg:col-span-2 space-y-6">
              {/* Target Configuration */}
              <Card
                className={`p-6 ${
                  isScanning ? "opacity-50 pointer-events-none" : ""
                }`}
              >
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Search className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold">
                        Target Configuration
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Enter the domain you want to scan
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="domain" className="text-sm font-medium">
                        Target Domain
                      </Label>
                      <Input
                        id="domain"
                        type="text"
                        value={targetDomain}
                        onChange={(e) => setTargetDomain(e.target.value)}
                        placeholder="example.com"
                        className="h-12 text-base"
                        disabled={isScanning}
                      />
                      <p className="text-xs text-muted-foreground">
                        Enter the root domain without protocol (e.g.,
                        example.com)
                      </p>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Selected Configuration Summary */}
              {selectedScan && (
                <Card className="p-4 bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          Selected:{" "}
                          {
                            scanConfigurations.find(
                              (s) => s.id === selectedScan
                            )?.name
                          }
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {
                            scanConfigurations.find(
                              (s) => s.id === selectedScan
                            )?.description
                          }
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-xs flex-shrink-0"
                      >
                        {
                          scanConfigurations.find((s) => s.id === selectedScan)
                            ?.duration
                        }
                      </Badge>
                    </div>
                  </div>

                  {/* Main scan button */}
                  <div className="relative mt-4 overflow-hidden rounded-md">
                    <Button
                      className="w-full h-12 text-base font-medium relative z-10"
                      disabled={!targetDomain.trim() || isScanning}
                      onClick={handleScan}
                    >
                      <Search className="w-4 h-4 mr-2" />
                      {isScanning
                        ? `Scanning... ${scanProgress}%`
                        : `Start ${
                            scanConfigurations.find(
                              (s) => s.id === selectedScan
                            )?.name
                          }`}
                    </Button>

                    {/* Animated progress background */}
                    {isScanning && (
                      <>
                        {/* Progress bar */}
                        <div
                          className="absolute inset-0 bg-success/20 transition-all duration-1000 ease-out rounded-md"
                          style={{ width: `${scanProgress}%` }}
                        />

                        {/* Scanning animation overlay */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-success/10 to-transparent animate-pulse rounded-md" />

                        {/* Moving highlight effect */}
                        <div
                          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-pulse rounded-md opacity-50"
                          style={{
                            animation: "scan-progress 2s ease-in-out infinite",
                            background:
                              "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.1) 50%, transparent 100%)",
                          }}
                        />
                      </>
                    )}
                  </div>

                  {/* Start new scan button - only visible when scanning */}
                  {isScanning && (
                    <Button
                      variant="outline"
                      className="w-full h-10 text-sm font-medium mt-2"
                      onClick={handleStartNewScan}
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Start a new scan
                    </Button>
                  )}
                </Card>
              )}

              {/* Recent Scans */}
              <Card className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-info/10 flex items-center justify-center">
                      <Calendar className="w-4 h-4 text-info" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold">Recent Scans</h2>
                      <p className="text-sm text-muted-foreground">
                        Review your previous scan results
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {scanHistory.map((scan) => (
                      <div
                        key={scan.scanId}
                        className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="space-y-1">
                            <div className="font-medium text-sm">
                              {scan.domainName}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{scan.scanType}</span>
                              <span>•</span>
                              <span>{scan.lastUpdatedAt}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <Badge
                              variant={
                                scan.status === "Completed"
                                  ? "default"
                                  : "destructive"
                              }
                              className="text-xs"
                            >
                              {scan.status}
                            </Badge>
                            {scan.status === "Completed" && (
                              <div className="text-xs text-muted-foreground mt-1">
                                {scan.findings} findings
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewResults(scan.scanId)}
                              disabled={scan.status !== "Completed"}
                              className="h-8 px-3"
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              View Results
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteScan(scan.id)}
                              className="h-8 px-3 text-destructive hover:text-destructive"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>

            {/* Right Column - Scan Configuration */}
            <div className="lg:col-span-1">
              <Card
                className={`p-6 flex flex-col ${
                  isScanning ? "opacity-50 pointer-events-none" : ""
                }`}
              >
                <div className="space-y-4 flex-1">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Scan Configuration
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Choose the type of scan that best fits your security
                      assessment needs
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 flex-1">
                    {scanConfigurations.map((config) => {
                      const IconComponent = config.icon
                      const isSelected = selectedScan === config.id

                      return (
                        <div
                          key={config.id}
                          onClick={() =>
                            !isScanning && setSelectedScan(config.id)
                          }
                          className={`relative p-4 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-sm ${
                            isSelected
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-border hover:border-border/80 bg-card"
                          } ${isScanning ? "cursor-not-allowed" : ""}`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-8 h-8 rounded-lg ${config.color}/10 flex items-center justify-center flex-shrink-0`}
                            >
                              <IconComponent
                                className={`w-4 h-4 ${config.color.replace(
                                  "bg-",
                                  "text-"
                                )}`}
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-medium text-sm">
                                  {config.name}
                                </h3>
                                {config.recommended && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs bg-info/10 text-info border-info/20 px-1.5 py-0.5"
                                  >
                                    Recommended
                                  </Badge>
                                )}
                                {isSelected && (
                                  <CheckCircle2 className="w-4 h-4 text-primary ml-auto" />
                                )}
                              </div>

                              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                                <Clock className="w-3 h-3" />
                                <span>{config.duration}</span>
                              </div>

                              <p className="text-xs text-muted-foreground leading-relaxed mb-2">
                                {config.description}
                              </p>

                              <div className="flex flex-wrap gap-1">
                                {config.includes
                                  .slice(0, 2)
                                  .map((item, index) => (
                                    <Badge
                                      key={index}
                                      variant="outline"
                                      className="text-xs px-1.5 py-0.5 bg-muted/30 h-5"
                                    >
                                      {item}
                                    </Badge>
                                  ))}
                                {config.includes.length > 2 && (
                                  <Badge
                                    variant="outline"
                                    className="text-xs px-1.5 py-0.5 bg-muted/30 h-5"
                                  >
                                    +{config.includes.length - 2} more
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes scan-progress {
          0% {
            transform: translateX(-100%);
          }
          50% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  )
}
