import { useEffect, useMemo, useState } from "react"
import { Header } from "@/features/easmV2/components/dashboard/Header"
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
  Filter,
  Download,
  Search,
  ExternalLink,
  ChevronDown,
  MoreHorizontal,
} from "lucide-react"
import { useOutletContext } from "react-router"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

// const getSeverityColor = (severity: string) => {
//   switch (severity) {
//     case "High":
//       return "bg-critical text-critical-foreground"
//     case "Medium":
//       return "bg-warning text-warning-foreground"
//     case "Low":
//       return "bg-info text-info-foreground"
//     case "Info":
//       return "bg-success text-success-foreground"
//     default:
//       return "bg-muted text-muted-foreground"
//   }
// }

// const getRiskGradeColor = (grade: string) => {
//   switch (grade) {
//     case "A":
//       return "bg-success/10 text-success border-success/20"
//     case "B":
//       return "bg-info/10 text-info border-info/20"
//     case "C":
//       return "bg-warning/10 text-warning border-warning/20"
//     case "D":
//       return "bg-critical/10 text-critical border-critical/20"
//     default:
//       return "bg-muted/10 text-muted-foreground border-muted/20"
//   }
// }

export default function Assessment() {
  const allScanOverview = useOutletContext<any>()
  const assetsData = useMemo(() => {
    return (allScanOverview?.detailedAssets || []).map((asset, key) => ({
      id: key,
      assessmentName: asset.assessmentName,
      ports: asset.ports.join(", "),
      technology: asset.technology.join(", "),
      endpoints: asset.endpoints.join(", "),
      waybackUrls: `${asset.waybackUrls.length} URLs`,
      screenshot: asset.screenshot || "",
    }))
  }, [allScanOverview])
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filteredData, setFilteredData] = useState(assetsData)
  const [isScreenshotPanelOpen, setIsScreenshotPanelOpen] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState<any>(null)

  useEffect(() => {
    setFilteredData(assetsData)
  }, [assetsData])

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
    const filtered = assetsData.filter(
      (item) =>
        item.assetName.toLowerCase().includes(term.toLowerCase()) ||
        item.ports.toLowerCase().includes(term.toLowerCase()) ||
        item.technology.toLowerCase().includes(term.toLowerCase()) ||
        item.endpoints.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredData(filtered)
  }

  const handleScreenshotClick = (asset: any) => {
    setSelectedAsset(asset)
    setIsScreenshotPanelOpen(true)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Security Assessment</h1>
            <p className="text-muted-foreground mt-1">
              Comprehensive analysis of discovered assets and their details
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
                {assetsData.length.toLocaleString()} assets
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

        {/* Assessment Results Table */}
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
                    Assessment Name
                  </TableHead>
                  <TableHead className="font-semibold">Ports</TableHead>
                  <TableHead className="font-semibold">Technology</TableHead>
                  <TableHead className="font-semibold">Endpoints</TableHead>
                  <TableHead className="font-semibold">Wayback URLs</TableHead>
                  <TableHead className="font-semibold">Screenshot</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((asset) => (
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
        {/* <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
        </div> */}

        {/* Screenshot Panel */}
        <Sheet
          open={isScreenshotPanelOpen}
          onOpenChange={(open) => {
            if (!open) {
              setIsScreenshotPanelOpen(false)
              setSelectedAsset(null)
            }
          }}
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
