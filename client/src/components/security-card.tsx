
"use client"

import type React from "react"
import { type ReactNode, useRef } from "react"
import { motion, useMotionValue, useTransform, AnimatePresence } from "framer-motion"
import { AlertTriangle, Server, ChevronRight, Smartphone, Calendar } from "lucide-react"
import { cn } from "@/lib/utils"

interface SecurityCardProps {
  id: string
  title: string
  description: string
  icon: ReactNode
  isActive: boolean
  isHovered: boolean
  onHover: () => void
  onLeave: () => void
  onClick: () => void
  animationType: "loading" | "circle" | "typing"
  stats?  : {
    threats: number
    assets: number
  }
  featured?: boolean
  comingSoon?: boolean
  fullWidth?: boolean
  classname?: string
}

export default function SecurityCard({
  title,
  description,
  icon,
  isActive,
  isHovered,
  onHover,
  onLeave,
  onClick,
  animationType,
  stats,
  comingSoon = false,
  fullWidth = false,
  classname,
}: SecurityCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)

  // For tilt effect
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotateX = useTransform(y, [-100, 100], [2, -2])
  const rotateY = useTransform(x, [-100, 100], [-2, 2])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return

    const rect = cardRef.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    x.set(e.clientX - centerX)
    y.set(e.clientY - centerY)
  }

  const handleMouseLeave = () => {
    onLeave()
    x.set(0)
    y.set(0)
  }
  return (
    <motion.div
      ref={cardRef}
      className={cn(
        "relative rounded-xl overflow-hidden",
        "transition-all duration-300",
        "bg-gradient-to-br backdrop-blur-sm",
        "h-[320px]",
         fullWidth ? "md:col-span-2 h-[320px]" : "h-[320px]",
        isActive
          ? "from-blue-50/90 to-blue-100/90 shadow-lg shadow-blue-200/50 border border-blue-300"
          : isHovered
            ? "from-white/90 to-blue-50/90 shadow-md shadow-blue-100/50 border border-blue-200"
            : "from-white/80 to-blue-50/80 shadow border border-blue-100/80",
            classname
      )}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1000,
        cursor: comingSoon ? "default" : "pointer",
      }}
      whileHover={{
        scale: 1.02,
        transition: { duration: 0.2, ease: "easeOut" },
      }}
      whileTap={{
        scale: comingSoon ? 1.02 : 0.98,
        transition: { duration: 0.1 },
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={onHover}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      layout
    >
      {/* Enhanced glowing border effect */}
      <motion.div
        className="absolute inset-0 rounded-xl opacity-0"
        animate={{
          opacity: isActive ? [0, 0.3, 0.1] : isHovered ? 0.1 : 0,
          boxShadow: isActive
            ? "0 0 20px 2px rgba(59, 130, 246, 0.3)"
            : isHovered
              ? "0 0 15px 1px rgba(59, 130, 246, 0.2)"
              : "none",
        }}
        transition={{ duration: 1, repeat: isActive ? Number.POSITIVE_INFINITY : 0 }}
      />

      {/* Card content with improved styling */}
      <AnimatePresence initial={false} mode="wait">
        {comingSoon && isHovered ? (
          <motion.div
            key="back"
            className="absolute inset-0 bg-gradient-to-br from-blue-600/95 to-indigo-700/95 p-5 flex flex-col items-center justify-center text-white"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
              duration: 0.4,
            }}
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                y: [0, -5, 0],
              }}
              transition={{
                delay: 0.2,
                duration: 0.5,
                y: {
                  repeat: Number.POSITIVE_INFINITY,
                  repeatType: "reverse",
                  duration: 2,
                  ease: "easeInOut",
                },
              }}
              className="text-center"
            >
              <div className="mb-6 flex justify-center">
                <div className="bg-white/20 p-4 rounded-full">
                  <Smartphone className="h-10 w-10" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-3">Coming Soon</h2>
              <p className="text-sm text-blue-100 mb-8">
                Our mobile app security scanner is currently in development and will be available soon.
              </p>
              <div className="inline-flex items-center gap-2 bg-white/20 px-5 py-2.5 rounded-full text-sm font-medium">
                <Calendar className="h-4 w-4" />
                Q2 2025
              </div>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="front"
            className="p-5 h-full flex flex-col justify-between relative z-10"
            initial={comingSoon ? { rotateY: -90, opacity: 0 } : undefined}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={comingSoon ? { rotateY: 90, opacity: 0 } : undefined}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
              duration: 0.4,
            }}
          >
            <div>
              <div className="flex justify-between items-start mb-4">
                <motion.div
                  initial={{ scale: 1 }}
                  animate={
                    isActive
                      ? {
                          scale: [1, 1.1, 1],
                          rotate: [0, 5, 0],
                          filter: [
                            "drop-shadow(0 0 0px rgba(59, 130, 246, 0))",
                            "drop-shadow(0 0 8px rgba(59, 130, 246, 0.5))",
                            "drop-shadow(0 0 0px rgba(59, 130, 246, 0))",
                          ],
                        }
                      : isHovered
                        ? {
                            scale: [1, 1.05, 1],
                            filter: [
                              "drop-shadow(0 0 0px rgba(59, 130, 246, 0))",
                              "drop-shadow(0 0 5px rgba(59, 130, 246, 0.3))",
                              "drop-shadow(0 0 0px rgba(59, 130, 246, 0))",
                            ],
                          }
                        : undefined
                  }
                  transition={{
                    duration: 0.5,
                    repeat: isActive ? Number.POSITIVE_INFINITY : 0,
                  }}
                >
                  {icon}
                </motion.div>
              </div>
              <h3 className="text-xl font-semibold mb-2">{title}</h3>
              <p className="text-sm text-gray-600">{description}</p>
            </div>
            {
              stats && (
                   <div className="mt-4">
              <div className="flex justify-between items-center text-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  <span>{stats?.threats} threats</span>
                </div>
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-blue-500" />
                  <span>{stats?.assets} assets</span>
                </div>
              </div>
            </div>
              )
            }
         
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

