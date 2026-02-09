"use client"

import { motion, AnimatePresence } from "framer-motion"
import { AlertTriangle, Search } from "lucide-react"

interface StatusIndicatorProps {
  status: "online" | "scanning" | "alert"
}

export default function StatusIndicator({ status }: StatusIndicatorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-2 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full shadow-sm border border-blue-100"
    >
      <AnimatePresence mode="wait">
        {status === "scanning" && (
          <motion.div
            key="scanning"
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="flex items-center"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
            >
              <Search className="h-6 w-6 text-blue-600" />
            </motion.div>
          </motion.div>
        )}

        {status === "alert" && (
          <motion.div
            key="alert"
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="flex items-center"
          >
            <motion.div
              animate={{
                scale: [1, 1.2, 1],
              }}
              transition={{ duration: 0.4, repeat: Number.POSITIVE_INFINITY }}
            >
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

