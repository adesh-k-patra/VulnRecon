import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ChevronDown,
  Download,
  ExternalLink,
  Filter,
  MoreHorizontal,
  Search,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useOutletContext } from "react-router"
import { formatTimestamp } from "../api/api"
import { VulnerabilityPanel } from "../components/assessment/VulnerabilityPanel"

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

export default function Vulnerabilities() {
  const allScanOverview = useOutletContext<any>()
  const vulnerabilitiesData = useMemo(() => {
    const vulnerabilities = (
      allScanOverview?.detailedVulnerabilities || []
    ).map((vul, key) => {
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
        timestamp: formatTimestamp(vul.timestamp),
      }
    })

    return vulnerabilities
  }, [allScanOverview])

  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filteredData, setFilteredData] = useState(vulnerabilitiesData)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [selectedVulnerability, setSelectedVulnerability] = useState<any>(null)

  useEffect(() => {
    setFilteredData(vulnerabilitiesData)
  }, [vulnerabilitiesData])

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
    const filtered = vulnerabilitiesData.filter(
      (item) =>
        item.severity.toLowerCase().includes(term.toLowerCase()) ||
        item.title.toLowerCase().includes(term.toLowerCase()) ||
        item.reference.toLowerCase().includes(term.toLowerCase()) ||
        item.assetName.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredData(filtered)
  }

  const handleSeverityClick = (severity: string, finding: any) => {
    console.log("inside here")
    const mockVulnerability = {
      id: finding.cve || "internal-" + finding.id,
      cve: finding.cve || "N/A",
      title: finding.title,
      severity: severity as "High" | "Medium" | "Low" | "Info",
      score: finding.riskScore,
      openDate: finding.timestamp,
      lastOpenDate: null,
      lastValidated: null,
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
        "Scan ID": null,
        "Discovery Time": finding.timestamp,
      },
    }

    setSelectedVulnerability(mockVulnerability)
    setIsPanelOpen(true)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Latest Vulnerabilities</h1>
            <p className="text-muted-foreground mt-1">
              Comprehensive insights on newly discovered security issues and
              risks
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export Results
            </Button>
            <Button variant="outline">
              <Filter className="w-4 h-4 mr-2" />
              Advanced Filters
            </Button>
          </div>
        </div>

        {/* Search and Stats */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search assets, CVEs, or domains..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10 w-80"
                />
              </div>
              <div className="text-sm text-muted-foreground">
                Showing {filteredData.length.toLocaleString()} of{" "}
                {vulnerabilitiesData.length.toLocaleString()} assets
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
                        selectedRows.length === filteredData.length &&
                        filteredData.length > 0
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
                  <TableHead className="font-semibold">Asset Type</TableHead>
                  <TableHead className="font-semibold">CVE</TableHead>
                  <TableHead className="font-semibold">Risk Score</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((finding) => (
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
                        <span className="text-muted-foreground text-xs">-</span>
                      )}
                    </TableCell>

                    <TableCell className="p-4">
                      <div className="text-sm font-medium">
                        {finding.riskScore}
                      </div>
                    </TableCell>

                    <TableCell className="p-4">
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-critical">
                {filteredData.filter((item) => item.severity === "High").length}
              </div>
              <div className="text-sm text-muted-foreground">High Severity</div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-warning">
                {
                  filteredData.filter((item) => item.severity === "Medium")
                    .length
                }
              </div>
              <div className="text-sm text-muted-foreground">
                Medium Severity
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-info">
                {filteredData.filter((item) => item.severity === "Low").length}
              </div>
              <div className="text-sm text-muted-foreground">Low Severity</div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-success">
                {filteredData.filter((item) => item.severity === "Info").length}
              </div>
              <div className="text-sm text-muted-foreground">Info Level</div>
            </div>
          </Card>
        </div>

        {/* Vulnerability Panel */}
        <VulnerabilityPanel
          isOpen={isPanelOpen}
          onClose={() => setIsPanelOpen(false)}
          vulnerability={selectedVulnerability}
        />
      </div>
    </div>
  )
}
