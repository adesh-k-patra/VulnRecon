import axios from "axios"
import { format, formatISO } from "date-fns"

// API base URL - should be configured based on environment
const API_BASE_URL = "http://localhost:3001"

export interface RawBackendScanHistoryItem {
  id: string
  domainName: string
  initiatedAt: string | null
  status: string
  scanType: string
  subdomainCount: number
  vulnerabilityCount: number
  vulnerabilitySummary: {
    critical: number
    high: number
    medium: number
    low: number
    info?: number
  }
  overallRiskScore: number
}
export interface Domain {
  domain: string
  domainid: string
  name: string | null | undefined
  combined?: string[]
  httpx?: string[]
  nuclei?: string[]
  nuclei_json?: { [key: string]: any }[]
  naabu?: string[]
  screenshots?: string[]
  waybackurls?: string[]
  datetime?: string
  id?: number
}

export interface ScanState {
  status: "idle" | "running" | "paused" | "completed" | "error"
  progress: number
  currentStep?: string
  message?: string
}

export interface HealthStatus {
  status: string
  timestamp: string
  uptime: number
  memory: {
    rss: number
    heapTotal: number
    heapUsed: number
    external: number
  }
  cpu: {
    loadavg: number[]
    cpus: number
  }
  nuclei: {
    templates_path: string
    version: string
  }
}
export interface VulnerabilitySummary {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}
export interface RecentFinding {
  id: string
  title: string
  description: string
  severity: "Critical" | "High" | "Medium" | "Low" | "Info"
  location: string
  detected: string
  cvss?: number
  cwe?: string
  recommendation?: string
}
export interface VulnerabilityTrend {
  month: string
  critical: number
  high: number
  medium: number
  low: number
  info?: number
}
export interface ScanHistoryEntry {
  id: string
  domainName: string
  scanType: string
  timestamp: string | "N/A"
  status: "Completed" | "Failed" | "Running" | "Pending" | string
  subdomains: number
  vulnerabilities: {
    critical: number
    high: number
    medium: number
    low: number
    info?: number
  }
  vulnerabilityTotalCount: number
  overallRiskScore: number
  duration: string | "N/A" | null
}

export interface RecentScanEntry {
  scanId: string
  domainName: string
  status: "Completed" | "Failed" | "Running" | "Pending" | string
  scanType: "Full Scan" | "Quick Scan" | "Discovery Scan" | string
  lastUpdatedAt: string
  findings: number
}

export interface ScanDetailEntry {
  id: string
  domain: string
  startTime: string
  endTime: string
  duration: string
  status: "Completed" | "Failed" | "Running" | "Pending" | string
  scanType: "Full Scan" | "Quick Scan" | "Discovery Scan" | string
  riskScore: number
  subdomains: {
    id: number
    name: string
    status: "Active" | "Inactive" | string
    reachable: boolean
    ipAddress: string
    ports: number[]
    technologies: string[]
    vulnerabilities: number
    riskScore: number
  }[]
  vulnerabilities: {
    id: number
    title: string
    severity: "Critical" | "High" | "Medium" | "Low" | "Info"
    cvss: number
    description: string
    affectedAssets: string[]
    location: string
    cwe: string
    recommendation: string
  }[]
  detailedSubdomains?: any[]
  detailedVulnerabilities?: any[]
  overallRiskScore?: number
  domainName?: string
  initiatedAt?: string
}

export const formatTimestamp = (time: string) => {
  if (!time) return "N/A"
  try {
    const dateObj = new Date(time)
    if (isNaN(dateObj.getTime())) return "N/A"

    // Example: "15th July 7:30 PM"
    return format(dateObj, "do MMMM h:mm a")
  } catch (e) {
    console.warn("Error parsing timestamp:", time, e)
    return "N/A"
  }
}

const basicAuth = btoa("demo:secretxx")

// API Service
const api = {
  axiosInstance: axios.create({
    baseURL: API_BASE_URL,
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "ngrok-skip-browser-warning": "1", // bypass ngrok warning page
    },
  }),

  // Health check
  getHealth: async (): Promise<HealthStatus> => {
    const response = await api.axiosInstance.get("/health")
    return response.data
  },

  // Domain operations
  getAllDomains: async (): Promise<Domain[]> => {
    const response = await api.axiosInstance.get("/domain/all")
    return response.data
  },

  getDomain: async (domainId: string): Promise<Domain> => {
    const response = await api.axiosInstance.get(`/domain/${domainId}`)
    return response.data
  },

  updateDomain: async (
    domainId: string,
    columnName: string,
    jsonbData: any
  ): Promise<{ message: string }> => {
    const response = await api.axiosInstance.put(`/domain/${domainId}`, {
      columnName,
      jsonbData,
    })
    return response.data
  },

  deleteDomain: async (domainId: string): Promise<Domain[]> => {
    const response = await api.axiosInstance.delete(`/domain/${domainId}`)
    return response.data
  },

  // Scan operations
  startScan: async (domain: string, scanType: string): Promise<void> => {
    await api.axiosInstance.get("/active-scan", {
      params: { domain, scanType },
    })
  },

  stopScan: async (): Promise<void> => {
    await api.axiosInstance.put("/stop-scan")
  },

  pauseScan: async (domain: string): Promise<void> => {
    await api.axiosInstance.post(`/pause-scan/${domain}`)
  },

  resumeScan: async (domain: string): Promise<void> => {
    await api.axiosInstance.post(`/resume-scan/${domain}`)
  },

  cancelScan: async (domain: string): Promise<void> => {
    await api.axiosInstance.post(`/cancel-scan/${domain}`)
  },

  getScanStatus: async (domain: string): Promise<ScanState> => {
    const response = await api.axiosInstance.get(`/scan-status`, {
      params: { domain },
    })
    return response.data
  },

  checkDomainStatus: async (domain: string): Promise<any> => {
    const response = await api.axiosInstance.get("/check-domain", {
      params: { domain },
    })
    return response.data
  },

  getVulnerabilitySummary: async (): Promise<VulnerabilitySummary> => {
    const response = await api.axiosInstance.get("/vulnerabilities/summary")
    return response.data
  },

  getRecentFindings: async (): Promise<RecentFinding[]> => {
    const response = await api.axiosInstance.get("/vulnerabilities/recent")
    return response.data
  },

  getVulnerabilityTrends: async (): Promise<VulnerabilityTrend[]> => {
    const response = await api.axiosInstance.get("/vulnerabilities/trends")
    return response.data
  },

  getScanHistory: async (): Promise<ScanHistoryEntry[]> => {
    try {
      const response = await api.axiosInstance.get<RawBackendScanHistoryItem[]>(
        `/scan/history`
      )
      const rawBackendData = response.data

      console.log("Raw backend /scan/history data:", rawBackendData)

      // const allDomains = await api.getAllDomains()
      // const domainLookup: Map<string, string> = new Map()
      // allDomains.forEach((d) => {
      //   if (d.domainid && d.domain) {
      //     domainLookup.set(d.domainid, d.domain)
      //   }
      // })

      const transformedHistory: ScanHistoryEntry[] = rawBackendData.map(
        (item) => {
          // let inferredDomainName = `Unknown Domain (ID: ${item.id.substring(
          //   0,
          //   8
          // )})`

          // if (item.id.startsWith("domain-")) {
          //   const domainUuidFromScanId = item.id.replace("domain-", "")
          //   inferredDomainName =
          //     domainLookup.get(domainUuidFromScanId) ||
          //     `Domain ID: ${domainUuidFromScanId}`
          // } else {
          //   inferredDomainName =
          //     domainLookup.get(item.id) ||
          //     `Unknown Scan (ID: ${item.id.substring(0, 8)})`
          // }

          let formattedTimestamp: string | "N/A"
          if (item.initiatedAt) {
            try {
              const dateObj = new Date(item.initiatedAt)
              if (!isNaN(dateObj.getTime())) {
                formattedTimestamp = formatISO(dateObj, {
                  representation: "complete",
                })
              } else {
                formattedTimestamp = "N/A"
              }
            } catch (e) {
              console.warn(
                "Error parsing initiatedAt timestamp:",
                item.initiatedAt,
                e
              )
              formattedTimestamp = "N/A"
            }
          } else {
            formattedTimestamp = "N/A"
          }

          const duration = `${Math.floor(Math.random() * 10) + 1}m ${Math.floor(
            Math.random() * 59
          )}s`

          return {
            id: item.id,
            domainName: item.domainName,
            scanType: item.scanType,
            timestamp: formattedTimestamp,
            status: item.status,
            subdomains: item.subdomainCount,
            vulnerabilities: {
              critical: item.vulnerabilitySummary.critical ?? 0,
              high: item.vulnerabilitySummary.high ?? 0,
              medium: item.vulnerabilitySummary.medium ?? 0,
              low: item.vulnerabilitySummary.low ?? 0,
              info: item.vulnerabilitySummary.info ?? 0,
            },
            vulnerabilityTotalCount: item.vulnerabilityCount,
            overallRiskScore: item.overallRiskScore,
            duration: duration,
          }
        }
      )

      return transformedHistory
    } catch (error) {
      console.error("API: Error fetching or transforming scan history:", error)
      throw error
    }
  },

  getAllScans: async (): Promise<RecentScanEntry[]> => {
    const response = await api.axiosInstance.get<RecentScanEntry[]>(`/scan/all`)
    const allScans = response.data
    console.log("All Scans API")
    console.log(allScans)
    return allScans.map((scan) => {
      return {
        scanId: scan.scanId,
        domainName: scan.domainName,
        status: scan.status,
        scanType: scan.scanType,
        lastUpdatedAt: formatTimestamp(scan.lastUpdatedAt),
        findings: scan.findings,
      }
    })
  },

  getOneScan: async (scanId_backend: string): Promise<any> => {
    try {
      const response = await api.axiosInstance.get<any>(
        `/scan/results/${scanId_backend}`
      )
      const scanData = response.data
      return {
        scanId: scanData.scanId,
        domainName: scanData.domainName,
        status: scanData.status,
        scanType: scanData.scanType,
        startTime: formatTimestamp(scanData.startedAt),
        endTime: formatTimestamp(scanData.completedAt),
        duration: scanData.duration,
        metrics: {
          assets: scanData.rawSubdomains?.length,
          vulnerabilities:
            scanData.vulnerabilitySummary.critical +
            scanData.vulnerabilitySummary.high +
            scanData.vulnerabilitySummary.medium +
            scanData.vulnerabilitySummary.low +
            scanData.vulnerabilitySummary.info,
          openPorts: scanData.detailedSubdomains.filter((subdomain) => {
            return subdomain.reachable
          }).length,
          ssl: scanData.detailedSubdomains.filter((subdomain) => {
            return subdomain.name.startsWith("https")
          }).length,
        },
        vulnerabilitySummary: scanData.vulnerabilitySummary,
        detailedVulnerabilities: scanData.detailedVulnerabilities,
        rawWaybackurls: scanData.rawWaybackurls,
        rawHttpx: scanData.rawHttpx,
      }
    } catch (error) {
      console.error(
        `Error fetching scan details for backend ID ${scanId_backend}:`,
        error
      )
      throw error
    }
  },

  deleteScan: async (scanId_backend: string): Promise<void> => {
    console.log(
      `Attempting to delete backend scan with UUID: ${scanId_backend}`
    )
    await api.axiosInstance.delete(`/scan-history/${scanId_backend}`)
    console.log(`Successfully deleted scan with backend ID: ${scanId_backend}`)
  },

  getScanDetails: async (
    scanId_backend: string
  ): Promise<ScanDetailEntry | null> => {
    try {
      const response = await api.axiosInstance.get<ScanDetailEntry>(
        `/scan-details/${scanId_backend}`
      )
      console.log(
        `Successfully fetched details for backend ID: ${scanId_backend}`,
        response.data
      )
      return response.data
    } catch (error) {
      console.error(
        `Error fetching scan details for backend ID ${scanId_backend}:`,
        error
      )
      throw error
    }
  },

  getAllScanOverview: async (): Promise<any> => {
    try {
      const response = await api.axiosInstance.get<any>(`/scan/all/overview`)
      console.log(`Successfully fetched all scan overview`, response.data)
      return response.data
    } catch (error) {
      console.error(`Error fetching all scan overview`, error)
      throw error
    }
  },
}

// Interceptor on api.axiosInstance
export const setupAxiosInterceptors = () => {
  // api.axiosInstance.interceptors.request.use(
  //   (config) => {
  //     const token = localStorage.getItem("keycloak_token")
  //     if (token) {
  //       config.params = {
  //         ...(config.params || {}),
  //         token,
  //       }
  //     }
  //     return config
  //   },
  //   (error) => {
  //     return Promise.reject(error)
  //   }
  // )
  // api.axiosInstance.interceptors.response.use(
  //   (response) => response,
  //   (error) => {
  //     if (error.response?.status === 401) {
  //       // Token expired or invalid
  //       localStorage.removeItem("keycloak_token")
  //       window.location.reload()
  //     }
  //     return Promise.reject(error)
  //   }
  // )
}

setupAxiosInterceptors()

export default api
