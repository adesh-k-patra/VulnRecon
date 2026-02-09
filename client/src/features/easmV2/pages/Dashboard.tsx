import { Header } from "@/features/easmV2/components/dashboard/Header"
import { MetricCard } from "@/features/easmV2/components/dashboard/MetricCard"
import { EnhancedAttackSurfaceMap } from "@/features/easmV2/components/dashboard/EnhancedAttackSurfaceMap"
import { ThreatChart } from "@/features/easmV2/components/dashboard/ThreatChart"
import { VulnerabilityList } from "@/features/easmV2/components/dashboard/VulnerabilityList"
import api from "../api/api"
import { useEffect, useState } from "react"
import { useOutletContext } from "react-router"

const Dashboard = () => {
  const allScanOverview = useOutletContext<any>()

  const dashboardData = {
    assets: {
      totalAssets: allScanOverview?.totalDiscovery || 0,
      change: allScanOverview?.change?.discovery || "0%",
      trend: allScanOverview?.change?.discovery?.startsWith("+") ?? true,
    },
    vulnerabilities: {
      totalAssets: allScanOverview?.totalVulnerabilities || 0,
      change: allScanOverview?.change?.vulnerabilities || "0%",
      trend: allScanOverview?.change?.vulnerabilities?.startsWith("+") ?? true,
    },
    webApps: allScanOverview?.totalWebApps || 0,
    apiEndpoints: allScanOverview?.totalApiEndpoints || 0,
    sslCertificates: allScanOverview?.totalSslCertificates || 0,
    openPorts: allScanOverview?.totalOpenPorts || 0,
    dnsRecords: allScanOverview?.totalDnsRecords || 0,
  }

  return (
    <div className="min-h-screen bg-background">
      {/* <Header headerData={headerData} /> */}

      <div className="p-6 space-y-6 animate-fade-in">
        {/* Key Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <MetricCard
            title="Total Assets"
            value={dashboardData.assets.totalAssets}
            change={dashboardData.assets.change}
            trend={dashboardData.assets.trend ? "up" : "down"}
            variant="info"
          />
          {/* <MetricCard
            title="Active Threats"
            value={1339}
            change="+5.8%"
            trend="up"
            variant="warning"
          /> */}
          <MetricCard
            title="Vulnerabilities"
            value={dashboardData.vulnerabilities.totalAssets}
            change={dashboardData.vulnerabilities.change}
            trend={dashboardData.vulnerabilities.trend ? "up" : "down"}
            variant="critical"
          />
          {/* <MetricCard
            title="Remediated"
            value={840}
            change="+18.3%"
            trend="up"
            variant="success"
          /> */}
        </div>

        {/* Secondary Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <MetricCard
            title="Web Applications"
            value={dashboardData.webApps}
            variant="default"
            className="text-center"
          />
          <MetricCard
            title="API Endpoints"
            value={dashboardData.apiEndpoints}
            variant="default"
            className="text-center"
          />
          {/* <MetricCard
            title="Subdomains"
            value={dashboardScanOverview}
            variant="default"
            className="text-center"
          /> */}
          <MetricCard
            title="SSL Certificates"
            value={dashboardData.sslCertificates}
            variant="default"
            className="text-center"
          />
          <MetricCard
            title="Open Ports"
            value={dashboardData.openPorts}
            variant="warning"
            className="text-center"
          />
          <MetricCard
            title="DNS Records"
            value={dashboardData.dnsRecords}
            variant="default"
            className="text-center"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Attack Surface Visualization */}
          <div className="lg:col-span-1">
            <EnhancedAttackSurfaceMap />
          </div>

          {/* Threat Analytics */}
          <div className="lg:col-span-1">
            <ThreatChart />
          </div>
        </div>

        {/* Vulnerabilities Section */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <VulnerabilityList />
          </div>

          {/* Quick Stats */}
          {/* <div className="space-y-4">
            <MetricCard
              title="Critical CVEs"
              value={23}
              change="+3 today"
              trend="up"
              variant="critical"
            />
            <MetricCard
              title="Avg. Response Time"
              value="4.2h"
              change="-12% this week"
              trend="down"
              variant="success"
            />
            <MetricCard
              title="Risk Score"
              value="7.8/10"
              change="No change"
              trend="neutral"
              variant="warning"
            />
          </div> */}
        </div>
      </div>
    </div>
  )
}

export default Dashboard
