"use client"

import { useEffect, useRef } from "react"
import { motion, type MotionValue, useTransform } from "framer-motion"

interface BackgroundGridProps {
  mouseX: MotionValue<number>
  mouseY: MotionValue<number>
}

export default function BackgroundGrid({ mouseX, mouseY }: BackgroundGridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Transform mouse position to subtle background movement
  const backgroundX = useTransform(mouseX, [0, window.innerWidth], [15, -15])
  const backgroundY = useTransform(mouseY, [0, window.innerHeight], [15, -15])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const resizeCanvas = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      drawGrid()
    }

    // Update the drawGrid function for a more polished look
    const drawGrid = () => {
      if (!ctx || !canvas) return

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Draw grid with improved styling
      const gridSize = 40
      const gridOpacity = 0.05 // More subtle grid lines

      ctx.strokeStyle = `rgba(59, 130, 246, ${gridOpacity})`
      ctx.lineWidth = 0.5

      // Vertical lines
      for (let x = 0; x <= canvas.width; x += gridSize) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, canvas.height)
        ctx.stroke()
      }

      // Horizontal lines
      for (let y = 0; y <= canvas.height; y += gridSize) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(canvas.width, y)
        ctx.stroke()
      }

      // Draw glowing dots at intersections with varying colors
      const dotRadius = 1
      const dotOpacity = 0.15

      for (let x = 0; x <= canvas.width; x += gridSize) {
        for (let y = 0; y <= canvas.height; y += gridSize) {
          // Random variation to make some dots brighter
          const randomOpacity = Math.random() * 0.15 + dotOpacity

          // Vary colors slightly for more visual interest
          const hue = Math.random() > 0.7 ? 210 : 220 // Slight variation in blue hue
          ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${randomOpacity})`

          ctx.beginPath()
          ctx.arc(x, y, dotRadius, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    // Enhanced wave effect function
    const createWave = () => {
      if (!ctx || !canvas) return

      const gridSize = 40
      const centerX = Math.floor(Math.random() * (canvas.width / gridSize)) * gridSize
      const centerY = Math.floor(Math.random() * (canvas.height / gridSize)) * gridSize

      const animateWavePoint = (x: number, y: number, delay: number) => {
        setTimeout(() => {
          if (!ctx) return

          // Clear previous dot
          ctx.clearRect(x - 8, y - 8, 16, 16)

          // Draw glowing dot with enhanced effect
          const glow = ctx.createRadialGradient(x, y, 0, x, y, 8)

          // Randomize color slightly for more visual interest
          const isSpecial = Math.random() > 0.8
          const color = isSpecial ? "rgba(56, 189, 248, 0.5)" : "rgba(59, 130, 246, 0.4)"
          const colorFade = isSpecial ? "rgba(56, 189, 248, 0)" : "rgba(59, 130, 246, 0)"

          glow.addColorStop(0, color)
          glow.addColorStop(1, colorFade)

          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(x, y, 8, 0, Math.PI * 2)
          ctx.fill()

          // Restore grid lines with enhanced effect
          setTimeout(() => {
            if (!ctx) return

            ctx.clearRect(x - 8, y - 8, 16, 16)

            // Redraw grid lines
            ctx.strokeStyle = `rgba(59, 130, 246, 0.05)`
            ctx.lineWidth = 0.5

            ctx.beginPath()
            ctx.moveTo(x - gridSize, y)
            ctx.lineTo(x + gridSize, y)
            ctx.stroke()

            ctx.beginPath()
            ctx.moveTo(x, y - gridSize)
            ctx.lineTo(x, y + gridSize)
            ctx.stroke()

            // Redraw dot with slight color variation
            const hue = Math.random() > 0.7 ? 210 : 220
            ctx.fillStyle = `hsla(${hue}, 100%, 60%, 0.15)`
            ctx.beginPath()
            ctx.arc(x, y, 1, 0, Math.PI * 2)
            ctx.fill()
          }, 400)
        }, delay)
      }

      // Create enhanced ripple effect with more points for smoother animation
      for (let radius = gridSize; radius <= gridSize * 10; radius += gridSize) {
        // Increased radius range
        const delay = (radius / gridSize - 1) * 70 // Faster animation

        // Calculate points on the circle with more points for smoother effect
        for (let angle = 0; angle < 360; angle += 20) {
          // More points for smoother circle
          const radians = (angle * Math.PI) / 180
          const x = centerX + Math.cos(radians) * radius
          const y = centerY + Math.sin(radians) * radius

          // Only animate points within canvas bounds
          if (x >= 0 && x <= canvas.width && y >= 0 && y <= canvas.height) {
            // Round to nearest grid point
            const gridX = Math.round(x / gridSize) * gridSize
            const gridY = Math.round(y / gridSize) * gridSize

            animateWavePoint(gridX, gridY, delay)
          }
        }
      }
    }

    // Enhanced dot animation function
    const animateDots = () => {
      if (!ctx || !canvas) return

      const gridSize = 40
      const numDotsToAnimate = 12 // More dots

      for (let i = 0; i < numDotsToAnimate; i++) {
        const x = Math.floor(Math.random() * (canvas.width / gridSize)) * gridSize
        const y = Math.floor(Math.random() * (canvas.height / gridSize)) * gridSize

        // Clear previous dot
        ctx.clearRect(x - 10, y - 10, 20, 20)

        // Draw more dynamic glowing dot
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 12)
        glow.addColorStop(0, "rgba(59, 130, 246, 0.5)")
        glow.addColorStop(0.5, "rgba(59, 130, 246, 0.2)")
        glow.addColorStop(1, "rgba(59, 130, 246, 0)")

        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(x, y, 12, 0, Math.PI * 2)
        ctx.fill()

        // Add a smaller, brighter center
        ctx.fillStyle = "rgba(59, 130, 246, 0.7)"
        ctx.beginPath()
        ctx.arc(x, y, 2, 0, Math.PI * 2)
        ctx.fill()

        // Restore grid lines and dot with a delay
        setTimeout(() => {
          if (!ctx) return

          ctx.clearRect(x - 12, y - 12, 24, 24)

          // Redraw grid lines
          ctx.strokeStyle = `rgba(59, 130, 246, 0.05)`
          ctx.lineWidth = 0.5

          ctx.beginPath()
          ctx.moveTo(x - gridSize, y)
          ctx.lineTo(x + gridSize, y)
          ctx.stroke()

          ctx.beginPath()
          ctx.moveTo(x, y - gridSize)
          ctx.lineTo(x, y + gridSize)
          ctx.stroke()

          // Redraw dot
          ctx.fillStyle = `rgba(59, 130, 246, 0.15)`
          ctx.beginPath()
          ctx.arc(x, y, 1, 0, Math.PI * 2)
          ctx.fill()
        }, 800)
      }
    }

    const dotAnimationInterval = setInterval(animateDots, 1200)
    const waveAnimationInterval = setInterval(createWave, 4000)

    window.addEventListener("resize", resizeCanvas)
    resizeCanvas()

    return () => {
      window.removeEventListener("resize", resizeCanvas)
      clearInterval(dotAnimationInterval)
      clearInterval(waveAnimationInterval)
    }
  }, [backgroundX, backgroundY])

  return (
    <>
      <motion.div className="absolute inset-0 z-0" style={{ x: backgroundX, y: backgroundY }}>
        <canvas ref={canvasRef} className="absolute inset-0" />
      </motion.div>
      <motion.div
        className="absolute inset-0 bg-gradient-to-br from-blue-50/40 via-indigo-50/30 to-blue-50/40 z-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5 }}
        style={{ x: backgroundX, y: backgroundY }}
      />
    </>
  )
}

