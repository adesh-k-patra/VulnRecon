import { Outlet } from "react-router-dom"
import { Header } from "@/features/easmV2/components/dashboard/Header"
import api from "../api/api"
import { useEffect, useState } from "react"

export default function Layout() {
  const [allScanOverview, setAllScanOverview] = useState<any>({})
  const fetchScanOverview = async () => {
    const response = await api.getAllScanOverview()
    setAllScanOverview(response)
  }
  useEffect(() => {
    fetchScanOverview()
  }, [])

  const headerData = {
    discovery: allScanOverview?.totalDiscovery || 0,
    scan: allScanOverview?.totalScans || 0,
    assessment: allScanOverview?.totalAssessments || 0,
    vulnerabilities: allScanOverview?.totalVulnerabilities || 0,
  }

  return (
    <div className="min-h-screen bg-background">
      <Header headerData={headerData} />
      <main className="p-6">
        <Outlet context={allScanOverview} />{" "}
        {/* This renders the current route (Dashboard, Scan, etc.) */}
      </main>
    </div>
  )
}
