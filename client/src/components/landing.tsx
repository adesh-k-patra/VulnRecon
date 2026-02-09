import type React from "react"
import { useState, useEffect } from "react"
import { motion, useMotionValue } from "framer-motion"
import { Shield, Lock, Code, Smartphone } from "lucide-react"
import SecurityCard from "@/components/security-card"
import BackgroundGrid from "@/components/background-grid"
import { cn } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { easmClient } from "@/lib/axiosClients"
import { getDomains } from "@/features/dast/lib/api"
import { mobileApi } from "@/features/Android/lib/apiConfig"
import { BarChart3 } from "lucide-react"

const serviceSequence = [
  "tdash",
  "easm",
  "dast",
  "swagger-pentest",
  "mobile",
] as const
export type Service = (typeof serviceSequence)[number]

export default function Landing() {
  const [activeCard, setActiveCard] = useState<string | null>(null)
  const [hoverCard, setHoverCard] = useState<string | null>(null)
  const [easmStats, setEasmStats] = useState({ threats: 0, assets: 0 })
  const [dastStats, setDastStats] = useState({ threats: 0, assets: 0 })
  const [mobileStats, setMobileStats] = useState({ threats: 0, assets: 0 })

  const navigate = useNavigate()

  // Mouse position for background effect
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  // Fetch EASM stats
  useEffect(() => {
    const fetchEasmStats = async () => {
      try {
        const response = await easmClient.get("/easm/domain/all")
        const domainsData = response.data || []

        // Filter out non-EASM domains
        const easmDomains = domainsData.filter(
          (domain: any) => domain.type === "EASM"
        )

        // Calculate total vulnerabilities (threats)
        const allVulData = easmDomains.flatMap((domain) => {
          const nucleiVulData = (domain.nuclei || []).flatMap((nuclei) => {
            const reports = nuclei.reports || []
            return reports.map(() => ({ severity: "info" }))
          })
          return [...nucleiVulData]
        })
        const threats = allVulData.filter((v) => v.severity === "info").length

        // Calculate total assets
        const assets = easmDomains.reduce((total, domain) => {
          const subfinderLength = (domain.subfinder || []).reduce(
            (sum, item) => sum + (item.data || []).length,
            0
          )
          return total + subfinderLength
        }, 0)

        setEasmStats({ threats, assets })
      } catch (error) {
        console.error("Error fetching EASM stats:", error)
      }
    }

    fetchEasmStats()
    const interval = setInterval(fetchEasmStats, 60000) // Refresh every minute
    return () => clearInterval(interval)
  }, [])

  // Fetch DAST stats
  useEffect(() => {
    const fetchDastStats = async () => {
      try {
        const response = await getDomains()
        const domainsData = response || []

        // Filter out non-DAST domains
        const dastDomains = domainsData.filter(
          (domain: any) => domain.type === "DAST"
        )

        // Calculate total vulnerabilities (threats)
        const allVulData = dastDomains.flatMap((domain) => {
          const zapVulData = (domain.zap || []).flatMap((zap) => {
            const summary = zap.summary || []
            return summary.map((item: any) => ({ severity: item.riskdesc }))
          })
          return [...zapVulData]
        })

        const threats = allVulData.length
        const assets = dastDomains.length

        setDastStats({ threats, assets })
      } catch (error) {
        console.error("Error fetching DAST stats:", error)
      }
    }

    fetchDastStats()
    const interval = setInterval(fetchDastStats, 60000) // Refresh every minute
    return () => clearInterval(interval)
  }, [])

  // Fetch Mobile stats
  useEffect(() => {
    const fetchMobileStats = async () => {
      try {
        const mobileBase =
          (import.meta.env as any).VITE_MOBILE_SERVICE_URL ||
          "http://localhost:7000"
        const res = await fetch(`${mobileBase}/api/v1/mobile-stats`)
        if (!res.ok) {
          setMobileStats({ threats: 0, assets: 0 })
          return
        }
        const data = await res.json()
        const { threats = 0, assets = 0 } = (data ?? {}) as any
        setMobileStats({ threats, assets })
      } catch (error) {
        console.error("Error fetching Mobile stats:", error)
        setMobileStats({ threats: 0, assets: 0 })
      }
    }

    fetchMobileStats()
    const interval = setInterval(fetchMobileStats, 60000) // Refresh every minute
    return () => clearInterval(interval)
  }, [])

  // Handle mouse move for the entire page
  const handleMouseMove = (e: React.MouseEvent) => {
    mouseX.set(e.clientX)
    mouseY.set(e.clientY)
  }

  const handleCardClick = (id: string) => {
    setActiveCard(id)

    // Remove delay and make navigation immediate
    if (id === "easm") {
      navigate("/easmV2")
    } else if (id === "pentester") {
      navigate("/pentester")
    } else if (id === "swagger-pentest") {
      navigate("/swagger-pentest")
    } else if (id === "mobile") {
      navigate("/mobile")
    } else if (id === "tdash") {
      navigate("/tdash")
    }
  }

  const serviceSequence = ["easm", "dast", "swagger-pentest", "mobile"] as const
  type Service = (typeof serviceSequence)[number]

  const [currentService, setCurrentService] = useState<Service>("easm")

  useEffect(() => {
    const id = setInterval(() => {
      setCurrentService((prev) => {
        const idx = serviceSequence.indexOf(prev)
        return serviceSequence[(idx + 1) % serviceSequence.length]
      })
    }, 4_000)
    return () => clearInterval(id)
  }, [])
  return (
    <main
      className="h-screen flex items-center justify-center p-3 sm:p-4 bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40 text-slate-800 relative overflow-hidden"
      onMouseMove={handleMouseMove}
    >
      <BackgroundGrid mouseX={mouseX} mouseY={mouseY} />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-6xl z-10 relative py-6"
      >
        {/* Floating security elements */}
        <SecurityElements />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <SecurityCard
            id="tdash"
            title="T-Tas Dashboard"
            description="Detect, prioritize, and fix with AI-driven security and zero noise for your apps, APIs, and mobile."
            icon={<BarChart3 className="h-8 w-8" />}
            isActive={activeCard === "tdash"}
            isHovered={hoverCard === "tdash"}
            onHover={() => setHoverCard("tdash")}
            onLeave={() => setHoverCard(null)}
            onClick={() => handleCardClick("tdash")}
            animationType="circle"
            featured={false}
            fullWidth
            classname="items-center justify-center text-center"
          />
        </div>
        {/* Security cards grid with improved layout - all cards same size */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* EASM Card */}
          <div>
            <SecurityCard
              id="easm"
              title="EASM"
              description="AI-powered attack surface management provides comprehensive visibility into your external digital footprint, identifying and mitigating potential security risks before they can be exploited."
              icon={<Shield className="h-8 w-8" />}
              isActive={activeCard === "easm"}
              isHovered={hoverCard === "easm"}
              onHover={() => setHoverCard("easm")}
              onLeave={() => setHoverCard(null)}
              onClick={() => handleCardClick("easm")}
              animationType="loading"
              stats={easmStats}
              featured={false}
            />
          </div>

          {/* AI-Powered Web DAST Card */}
          <div>
            <SecurityCard
              id="pentester"
              title="AI-Powered Web DAST"
              description="Dynamic application security testing that automatically identifies vulnerabilities in web applications through advanced AI analysis."
              icon={<Lock className="h-8 w-8" />}
              isActive={activeCard === "pentester"}
              isHovered={hoverCard === "pentester"}
              onHover={() => setHoverCard("pentester")}
              onLeave={() => setHoverCard(null)}
              onClick={() => handleCardClick("pentester")}
              animationType="circle"
              stats={dastStats}
              featured={false}
            />
          </div>

          {/* LLM Scanner Card */}
          <div>
            <SecurityCard
              id="api"
              title="Api pentester"
              description="An AI-powered API pentester that automatically identifies vulnerabilities in APIs through advanced AI analysis."
              icon={<Code className="h-8 w-8" />}
              isActive={activeCard === "swagger-pentest"}
              isHovered={hoverCard === "swagger-pentest"}
              onHover={() => setHoverCard("swagger-pentest")}
              onLeave={() => setHoverCard(null)}
              onClick={() => handleCardClick("swagger-pentest")}
              animationType="typing"
              stats={{
                threats: 0,
                assets: 17,
              }}
              featured={false}
              classname="h-[245px]"
            />
          </div>

          {/* Mobile App AI Scanner Card - with flip animation */}
          <div>
            <SecurityCard
              id="mobile"
              title="Mobile Scanner"
              description="AI-powered mobile app security analysis for iOS and Android applications, detecting vulnerabilities and compliance issues."
              icon={<Smartphone className="h-8 w-8" />}
              isActive={activeCard === "mobile"}
              isHovered={hoverCard === "mobile"}
              onHover={() => setHoverCard("mobile")}
              onLeave={() => setHoverCard(null)}
              onClick={() => handleCardClick("mobile")}
              animationType="circle"
              stats={{
                threats: mobileStats.threats,
                assets: mobileStats.assets,
              }}
              featured={false}
              classname="h-[245px]"
            />
          </div>
        </div>
      </motion.div>
    </main>
  )
}

// Floating security-themed elements
function SecurityElements() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {[...Array(30)].map((_, i) => {
        const size = Math.random() * 1.5 + 0.5
        const duration = Math.random() * 15 + 10

        // Determine color based on index for more variety
        let color
        if (i % 5 === 0) color = "bg-blue-400"
        else if (i % 5 === 1) color = "bg-indigo-400"
        else if (i % 5 === 2) color = "bg-cyan-400"
        else if (i % 5 === 3) color = "bg-sky-400"
        else color = "bg-violet-400"

        return (
          <motion.div
            key={i}
            className={cn(
              "absolute rounded-full opacity-20",
              color,
              "w-1 h-1 md:w-1.5 md:h-1.5"
            )}
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              width: `${size}px`,
              height: `${size}px`,
            }}
            animate={{
              y: [0, Math.random() * 50 - 25],
              x: [0, Math.random() * 50 - 25],
              opacity: [0.1, 0.3, 0.1],
              scale: [1, 1.5, 1],
            }}
            transition={{
              duration: duration,
              repeat: Number.POSITIVE_INFINITY,
              repeatType: "reverse",
              ease: "easeInOut",
              delay: Math.random() * 5,
            }}
          />
        )
      })}

      {/* Add some larger glowing orbs with enhanced effects */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={`orb-${i}`}
          className="absolute rounded-full opacity-0 mix-blend-screen"
          style={{
            background:
              i % 3 === 0
                ? "radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, rgba(59, 130, 246, 0) 70%)"
                : i % 3 === 1
                ? "radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, rgba(99, 102, 241, 0) 70%)"
                : "radial-gradient(circle, rgba(34, 211, 238, 0.3) 0%, rgba(34, 211, 238, 0) 70%)",
            width: `${Math.random() * 300 + 200}px`,
            height: `${Math.random() * 300 + 200}px`,
            left: `${Math.random() * 80 + 10}%`,
            top: `${Math.random() * 80 + 10}%`,
          }}
          animate={{
            opacity: [0, 0.3, 0],
            scale: [0.8, 1.2, 0.8],
            x: [0, Math.random() * 30 - 15],
            y: [0, Math.random() * 30 - 15],
          }}
          transition={{
            duration: 15 + i * 5,
            repeat: Number.POSITIVE_INFINITY,
            repeatType: "reverse",
            ease: "easeInOut",
            delay: i * 7,
          }}
        />
      ))}
    </div>
  )
}
