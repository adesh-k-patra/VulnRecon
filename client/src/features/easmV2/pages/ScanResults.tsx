import { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MetricCard } from "@/features/easmV2/components/dashboard/MetricCard"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { VulnerabilityPanel } from "@/features/easmV2/components/assessment/VulnerabilityPanel"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  ArrowLeft,
  Download,
  Search,
  ExternalLink,
  ChevronDown,
  MoreHorizontal,
  Clock,
  Calendar,
  Target,
  Shield,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Globe,
  Filter,
  FileText,
  BarChart3,
} from "lucide-react"
import api from "../api/api"

const getSeverityColor = (severity: string) => {
  switch (severity) {
    case "High":
      return "bg-critical text-critical-foreground"
    case "Medium":
      return "bg-warning text-warning-foreground"
    case "Low":
      return "bg-info text-info-foreground"
    case "Info":
      return "bg-success text-success-foreground"
    default:
      return "bg-muted text-muted-foreground"
  }
}

export default function ScanResults() {
  const { scanId } = useParams()
  const navigate = useNavigate()
  const [scanData, setScanData] = useState<any>({})
  const [findings, setFindings] = useState<any>([])
  const [assets, setAssets] = useState<any>([])
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filteredData, setFilteredData] = useState(findings)
  const [filteredAssets, setFilteredAssets] = useState(assets)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [selectedVulnerability, setSelectedVulnerability] = useState<any>(null)
  const [isScreenshotPanelOpen, setIsScreenshotPanelOpen] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState<any>(null)

  const fetchScanData = async () => {
    try {
      const response = await api.getOneScan(scanId || "")

      const findings = (response.detailedVulnerabilities || []).map(
        (vul, key) => {
          const rawTitle = vul?.title || ""
          const titlePart = rawTitle.includes(":")
            ? rawTitle.split(":")[1]
            : rawTitle

          const title = titlePart
            ? titlePart
                .split("-")
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(" ")
            : ""

          const references =
            vul?.full_ai_report?.Reference?.split(", ")
              .map((s) => s.trim())
              .filter(Boolean) || []

          return {
            id: key,
            severity: vul?.severity || "Unknown",
            title,
            description: vul?.description || "",
            assetName: vul?.affected_endpoint || "",
            cve: "",
            riskScore: 0,
            reference: references,
            exploitation: vul?.full_ai_report?.["Exploitation Steps"] || "",
          }
        }
      )

      const assetsMap = {}

      response.rawHttpx.data?.forEach((item) => {
        try {
          const urlObj = new URL(item.url)
          const hostname = urlObj.hostname

          if (!assetsMap[hostname]) {
            assetsMap[hostname] = {
              assessmentName: hostname,
              ports: new Set(),
              technologies: new Set(),
              endpoints: new Set(),
              waybackUrls: new Set(),
            }
          }

          if (item.port) assetsMap[hostname].ports.add(item.port)

          if (item.technologies && item.technologies !== "N/A") {
            item.technologies
              .split(",")
              .map((t) => t.trim())
              .forEach((tech) => assetsMap[hostname].technologies.add(tech))
          }
        } catch (err) {
          console.error("Invalid URL:", item.url)
        }
      })

      response.rawWaybackurls.data?.forEach((urlStr) => {
        try {
          const urlObj = new URL(urlStr)
          const hostname = urlObj.hostname
          const pathname = urlObj.pathname

          if (!assetsMap[hostname]) {
            assetsMap[hostname] = {
              assessmentName: hostname,
              ports: new Set(),
              technologies: new Set(),
              endpoints: new Set(),
              waybackUrls: new Set(),
            }
          }

          if (pathname && pathname !== "/") {
            assetsMap[hostname].endpoints.add(pathname)
          }

          // ✅ add full URL for uniqueness
          assetsMap[hostname].waybackUrls.add(urlStr)
        } catch (err) {
          console.error("Invalid Wayback URL:", urlStr)
        }
      })

      const assetsData = Object.values(assetsMap).map((asset, index) => ({
        id: index + 1,
        assessmentName: asset.assessmentName,
        ports: Array.from(asset.ports).join(", "),
        technology: Array.from(asset.technologies).join(", "),
        endpoints: Array.from(asset.endpoints).join(", "),
        waybackUrls: `${asset.waybackUrls.size} URLs`,
        screenshot: "",
      }))

      setScanData(response)
      setFindings(findings)
      setAssets(assetsData)
      console.log(response)
    } catch (error) {
      console.log(error)
    }
  }

  useEffect(() => {
    fetchScanData()
  }, [])

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(filteredData.map((item) => item.id))
    } else {
      setSelectedRows([])
    }
  }

  const handleRowSelect = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedRows([...selectedRows, id])
    } else {
      setSelectedRows(selectedRows.filter((rowId) => rowId !== id))
    }
  }

  const handleSearch = (term: string) => {
    setSearchTerm(term)
    const filtered = findings.filter(
      (item) =>
        item.title.toLowerCase().includes(term.toLowerCase()) ||
        item.assetName.toLowerCase().includes(term.toLowerCase()) ||
        item.description.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredData(filtered)

    // Filter assets for Assessment tab
    const filteredAssetsData = assets.filter(
      (asset) =>
        asset.assessmentName.toLowerCase().includes(term.toLowerCase()) ||
        asset.technology.toLowerCase().includes(term.toLowerCase()) ||
        asset.endpoints.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredAssets(filteredAssetsData)
  }

  const handleSeverityClick = (severity: string, finding: any) => {
    const mockVulnerability = {
      id: finding.cve || "internal-" + finding.id,
      cve: finding.cve || "N/A",
      title: finding.title,
      severity: severity as "High" | "Medium" | "Low" | "Info",
      score: finding.riskScore,
      openDate: scanData.startTime,
      lastOpenDate: scanData.startTime,
      lastValidated: scanData.endTime,
      summary: `${finding.title} found in ${finding.assetName}`,
      description: finding.description,
      url: `https://${finding.assetName}`,
      references: finding.reference.map((ref) => {
        return {
          title: ref,
          url: ref,
        }
      }),
      exploitation: finding.exploitation,
      groups: ["EXAMPLE"],
      tags: ["Vulnerability", "Security", "Web"],
      technicalDetails: {
        Asset: finding.assetName,
        "Asset Type": finding.assetType,
        "Risk Score": finding.riskScore,
        "Scan ID": scanId,
        "Discovery Time": scanData.startTime,
      },
    }

    setSelectedVulnerability(mockVulnerability)
    setIsPanelOpen(true)
  }

  const handleScreenshotClick = (asset: any) => {
    setSelectedAsset(asset)
    setIsScreenshotPanelOpen(true)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Page Header with Back Button */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate("/easmV2/scan")}
            className="h-8 w-8 p-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              Scan Results - {scanData.domainName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {scanData.scanType} • Completed {scanData.endTime}
            </p>
          </div>
        </div>

        {/* Tabbed Interface */}
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="findings" className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Findings
            </TabsTrigger>
            <TabsTrigger value="assessment" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Assessment
            </TabsTrigger>
            <TabsTrigger value="summary" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Summary
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab - Modern Clean Layout */}
          <TabsContent value="overview" className="space-y-8">
            {/* Hero Section - Scan Overview */}
            <section className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-2xl p-8 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-success/10 text-success rounded-full text-sm font-medium">
                    <CheckCircle className="w-4 h-4" />
                    {scanData.status}
                  </div>
                  <h2 className="text-3xl font-bold">Scan Complete</h2>
                  <p className="text-muted-foreground text-lg">
                    Successfully analyzed{" "}
                    <span className="font-semibold text-foreground">
                      {scanData.domainName}
                    </span>{" "}
                    using {scanData.scanType}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span className="text-sm">Scan Date</span>
                    </div>
                    <div className="font-semibold text-lg">
                      {scanData.startTime}
                    </div>
                  </div>
                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span className="text-sm">Duration</span>
                    </div>
                    <div className="font-semibold text-lg">
                      {scanData.duration}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Key Metrics Grid */}
            <section
              className="animate-fade-in"
              style={{ animationDelay: "0.1s" }}
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-1 h-8 bg-primary rounded-full"></div>
                <h3 className="text-2xl font-bold">Key Metrics</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Assets Discovered */}
                <div className="group relative p-6 bg-gradient-to-br from-background to-muted/20 rounded-xl border border-border/50 hover:border-primary/20 transition-all duration-300 hover:shadow-lg hover:scale-105">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-primary/10 rounded-lg">
                      <Target className="w-6 h-6 text-primary" />
                    </div>
                    <div className="text-xs text-success flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      +12%
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold">
                      {scanData.metrics?.assets}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Assets Discovered
                    </div>
                  </div>
                </div>

                {/* Vulnerabilities */}
                <div className="group relative p-6 bg-gradient-to-br from-background to-muted/20 rounded-xl border border-border/50 hover:border-warning/20 transition-all duration-300 hover:shadow-lg hover:scale-105">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-warning/10 rounded-lg">
                      <AlertTriangle className="w-6 h-6 text-warning" />
                    </div>
                    <div className="text-xs text-success flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 rotate-180" />
                      -5%
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold">
                      {scanData.metrics?.vulnerabilities}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Vulnerabilities Found
                    </div>
                  </div>
                </div>

                {/* Open Ports */}
                <div className="group relative p-6 bg-gradient-to-br from-background to-muted/20 rounded-xl border border-border/50 hover:border-info/20 transition-all duration-300 hover:shadow-lg hover:scale-105">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-info/10 rounded-lg">
                      <Globe className="w-6 h-6 text-info" />
                    </div>
                    <div className="text-xs text-warning flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      +3%
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold">
                      {scanData.metrics?.openPorts}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Open Ports
                    </div>
                  </div>
                </div>

                {/* SSL Certificates */}
                <div className="group relative p-6 bg-gradient-to-br from-background to-muted/20 rounded-xl border border-border/50 hover:border-success/20 transition-all duration-300 hover:shadow-lg hover:scale-105">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-success/10 rounded-lg">
                      <Shield className="w-6 h-6 text-success" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold">
                      {scanData.metrics?.ssl}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      SSL Certificates
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Severity Analysis */}
            <section
              className="animate-fade-in"
              style={{ animationDelay: "0.2s" }}
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-1 h-8 bg-primary rounded-full"></div>
                <h3 className="text-2xl font-bold">Security Analysis</h3>
              </div>

              <div className="bg-gradient-to-r from-background via-muted/10 to-background rounded-2xl p-8 border border-border/50">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                  {/* Critical Severity */}
                  <div className="text-center space-y-4 group">
                    <div className="relative">
                      <div className="w-20 h-20 mx-auto rounded-full bg-critical/10 flex items-center justify-center group-hover:bg-critical/20 transition-colors duration-300">
                        <div className="text-3xl font-bold text-critical">
                          {scanData.vulnerabilitySummary?.critical +
                            scanData.vulnerabilitySummary?.high || 0}
                        </div>
                      </div>
                      <div className="absolute -inset-2 rounded-full border-2 border-critical/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                    <div>
                      <div className="font-semibold text-critical">
                        Critical
                      </div>
                      <div className="text-xs text-muted-foreground">
                        High Priority
                      </div>
                    </div>
                  </div>

                  {/* Medium Severity */}
                  <div className="text-center space-y-4 group">
                    <div className="relative">
                      <div className="w-20 h-20 mx-auto rounded-full bg-warning/10 flex items-center justify-center group-hover:bg-warning/20 transition-colors duration-300">
                        <div className="text-3xl font-bold text-warning">
                          {scanData.vulnerabilitySummary?.medium || 0}
                        </div>
                      </div>
                      <div className="absolute -inset-2 rounded-full border-2 border-warning/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                    <div>
                      <div className="font-semibold text-warning">Medium</div>
                      <div className="text-xs text-muted-foreground">
                        Moderate Priority
                      </div>
                    </div>
                  </div>

                  {/* Low Severity */}
                  <div className="text-center space-y-4 group">
                    <div className="relative">
                      <div className="w-20 h-20 mx-auto rounded-full bg-info/10 flex items-center justify-center group-hover:bg-info/20 transition-colors duration-300">
                        <div className="text-3xl font-bold text-info">
                          {scanData.vulnerabilitySummary?.low || 0}
                        </div>
                      </div>
                      <div className="absolute -inset-2 rounded-full border-2 border-info/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                    <div>
                      <div className="font-semibold text-info">Low</div>
                      <div className="text-xs text-muted-foreground">
                        Low Priority
                      </div>
                    </div>
                  </div>

                  {/* Info Level */}
                  <div className="text-center space-y-4 group">
                    <div className="relative">
                      <div className="w-20 h-20 mx-auto rounded-full bg-success/10 flex items-center justify-center group-hover:bg-success/20 transition-colors duration-300">
                        <div className="text-3xl font-bold text-success">
                          {scanData.vulnerabilitySummary?.info || 0}
                        </div>
                      </div>
                      <div className="absolute -inset-2 rounded-full border-2 border-success/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                    <div>
                      <div className="font-semibold text-success">Info</div>
                      <div className="text-xs text-muted-foreground">
                        Informational
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </TabsContent>

          {/* Findings Tab */}
          <TabsContent value="findings" className="space-y-6">
            {/* Search and Filter */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search findings..."
                      value={searchTerm}
                      onChange={(e) => handleSearch(e.target.value)}
                      className="pl-10 w-80"
                    />
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Showing {findings.length} of {findings.length} findings
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-critical" />
                    <span>High Severity</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-warning" />
                    <span>Medium Severity</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-info" />
                    <span>Low Severity</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-success" />
                    <span>Info</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Findings Table */}
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b bg-muted/20">
                      <TableHead className="w-12 p-4">
                        <Checkbox
                          checked={
                            selectedRows.length === findings.length &&
                            findings.length > 0
                          }
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead className="font-semibold">
                        <div className="flex items-center gap-2">
                          Severity
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </TableHead>
                      <TableHead className="font-semibold">Finding</TableHead>
                      <TableHead className="font-semibold">Asset</TableHead>
                      <TableHead className="font-semibold">
                        Asset Type
                      </TableHead>
                      <TableHead className="font-semibold">CVE</TableHead>
                      <TableHead className="font-semibold">
                        Risk Score
                      </TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {findings.map((finding) => (
                      <TableRow
                        key={finding.id}
                        className="hover:bg-muted/30 transition-colors border-b border-border/50"
                      >
                        <TableCell className="p-4">
                          <Checkbox
                            checked={selectedRows.includes(finding.id)}
                            onCheckedChange={(checked) =>
                              handleRowSelect(finding.id, checked as boolean)
                            }
                          />
                        </TableCell>

                        <TableCell className="p-4">
                          <Badge
                            className={`text-xs font-medium cursor-pointer hover:opacity-80 transition-opacity ${getSeverityColor(
                              finding.severity
                            )}`}
                            onClick={() =>
                              handleSeverityClick(finding.severity, finding)
                            }
                          >
                            {finding.severity}
                          </Badge>
                        </TableCell>

                        <TableCell className="p-4">
                          <div>
                            <div className="font-medium text-sm">
                              {finding.title}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              {finding.description.length > 50
                                ? finding.description.slice(0, 50) + "..."
                                : finding.description}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="text-primary hover:text-primary/80 cursor-pointer font-medium text-sm">
                              {finding.assetName}
                            </span>
                            <ExternalLink className="w-3 h-3 text-muted-foreground" />
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <Badge variant="outline" className="text-xs">
                            {finding.assetType}
                          </Badge>
                        </TableCell>

                        <TableCell className="p-4">
                          {finding.cve ? (
                            <Badge
                              variant="outline"
                              className="text-xs bg-critical/10 text-critical border-critical/20 hover:bg-critical/20 cursor-pointer"
                            >
                              {finding.cve}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              -
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="text-sm font-medium">
                            {finding.riskScore}
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* Assessment Tab - Asset Discovery */}
          <TabsContent value="assessment" className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Asset Discovery</h2>
                <p className="text-muted-foreground mt-1">
                  Comprehensive listing of all discovered assets and their
                  details
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Button variant="outline">
                  <Download className="w-4 h-4 mr-2" />
                  Export Assets
                </Button>
                <Button variant="outline">
                  <Filter className="w-4 h-4 mr-2" />
                  Advanced Filters
                </Button>
              </div>
            </div>

            {/* Asset Search */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search assets, technologies, or endpoints..."
                      value={searchTerm}
                      onChange={(e) => handleSearch(e.target.value)}
                      className="pl-10 w-80"
                    />
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Showing {assets.length.toLocaleString()} of{" "}
                    {assets.length.toLocaleString()} assets
                  </div>
                </div>
              </div>
            </Card>

            {/* Assets Table */}
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b bg-muted/20">
                      <TableHead className="w-12 p-4">
                        <Checkbox
                          checked={
                            selectedRows.length === assets.length &&
                            assets.length > 0
                          }
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead className="font-semibold">
                        Assessment Name
                      </TableHead>
                      <TableHead className="font-semibold">Ports</TableHead>
                      <TableHead className="font-semibold">
                        Technology
                      </TableHead>
                      <TableHead className="font-semibold">Endpoints</TableHead>
                      <TableHead className="font-semibold">
                        Wayback URLs
                      </TableHead>
                      <TableHead className="font-semibold">
                        Screenshot
                      </TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assets.map((asset) => (
                      <TableRow
                        key={asset.id}
                        className="hover:bg-muted/30 transition-colors border-b border-border/50"
                      >
                        <TableCell className="p-4">
                          <Checkbox
                            checked={selectedRows.includes(asset.id)}
                            onCheckedChange={(checked) =>
                              handleRowSelect(asset.id, checked as boolean)
                            }
                          />
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="text-primary hover:text-primary/80 cursor-pointer font-medium">
                              {asset.assessmentName}
                            </span>
                            <ExternalLink className="w-3 h-3 text-muted-foreground" />
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="text-sm font-mono text-muted-foreground">
                            {asset.ports}
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="text-sm text-muted-foreground">
                            {asset.technology}
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <div className="text-sm text-muted-foreground max-w-[200px] truncate">
                            {asset.endpoints}
                          </div>
                        </TableCell>

                        <TableCell className="p-4">
                          <Badge variant="outline" className="text-xs">
                            {asset.waybackUrls}
                          </Badge>
                        </TableCell>

                        <TableCell className="p-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleScreenshotClick(asset)}
                            className="text-xs"
                          >
                            View
                          </Button>
                        </TableCell>

                        <TableCell className="p-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* Summary Tab */}
          <TabsContent value="summary" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Executive Summary */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">
                  Executive Summary
                </h3>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2">Scan Overview</h4>
                    <p className="text-sm text-muted-foreground">
                      Completed security assessment of {scanData.domainName}{" "}
                      revealed {scanData.metrics?.vulnerabilities}{" "}
                      vulnerabilities across {scanData.metrics?.assets}{" "}
                      discovered assets.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">Key Findings</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>
                        •{" "}
                        {scanData.vulnerabilitySummary?.critical +
                          scanData.vulnerabilitySummary?.high || 0}{" "}
                        high-severity vulnerabilities requiring immediate
                        attention
                      </li>
                      <li>
                        • {scanData.vulnerabilitySummary?.medium || 0}{" "}
                        medium-severity issues identified
                      </li>
                      <li>
                        • {scanData.metrics?.openPorts} open ports discovered
                        across the infrastructure
                      </li>
                      <li>
                        • {scanData.metrics?.ssl} SSL certificates analyzed
                      </li>
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Recommendations */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Recommendations</h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-critical mt-2 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-sm">
                        Immediate Action Required
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Address high-severity vulnerabilities, especially SQL
                        injection and RCE issues.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-warning mt-2 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-sm">
                        Security Hardening
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Implement security headers and strengthen SSL/TLS
                        configurations.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-info mt-2 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-sm">Monitoring</h4>
                      <p className="text-xs text-muted-foreground">
                        Set up continuous monitoring for newly discovered
                        assets.
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Export Options */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Export Options</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Button variant="outline" className="justify-start">
                  <Download className="w-4 h-4 mr-2" />
                  PDF Report
                </Button>
                <Button variant="outline" className="justify-start">
                  <Download className="w-4 h-4 mr-2" />
                  CSV Data
                </Button>
                <Button variant="outline" className="justify-start">
                  <Download className="w-4 h-4 mr-2" />
                  JSON Export
                </Button>
              </div>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Vulnerability Panel */}
        <VulnerabilityPanel
          isOpen={isPanelOpen}
          onClose={() => setIsPanelOpen(false)}
          vulnerability={selectedVulnerability}
        />

        {/* Screenshot Panel */}
        <Sheet
          open={isScreenshotPanelOpen}
          onOpenChange={setIsScreenshotPanelOpen}
        >
          <SheetContent side="right" className="w-[600px] sm:w-[600px]">
            <SheetHeader>
              <SheetTitle>Asset Screenshot</SheetTitle>
              <SheetDescription>
                {selectedAsset?.assessmentName}
              </SheetDescription>
            </SheetHeader>

            {selectedAsset && (
              <div className="mt-6 space-y-6">
                {/* Screenshot Image */}
                <div className="aspect-video rounded-lg overflow-hidden border">
                  <img
                    src={selectedAsset.screenshot}
                    alt={`Screenshot of ${selectedAsset.assessmentName}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Asset Details */}
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-sm mb-2">
                      Asset Details
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Name:</span>
                        <div className="font-medium">
                          {selectedAsset.assessmentName}
                        </div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">
                          Open Ports:
                        </span>
                        <div className="font-mono">{selectedAsset.ports}</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-sm">
                      Technology Stack:
                    </span>
                    <div className="font-medium text-sm mt-1">
                      {selectedAsset.technology}
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-sm">
                      Discovered Endpoints:
                    </span>
                    <div className="font-mono text-sm mt-1 bg-muted/50 p-2 rounded">
                      {selectedAsset.endpoints}
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-sm">
                      Wayback Machine:
                    </span>
                    <div className="font-medium text-sm mt-1">
                      {selectedAsset.waybackUrls} found
                    </div>
                  </div>

                  <div className="pt-4 border-t">
                    <Button className="w-full" variant="outline">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Open Asset
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </div>
  )
}
