import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "path"
// LLM Server Backend API
process.env.VITE_PUBLIC_LLM_SERVER_API =
  process.env.LLM_SERVER_API || "http://localhost:15500"
//EASM
process.env.VITE_PUBLIC_EASM_SERVER_API =
  process.env.EASM_SERVER_API || "http://localhost:5001"
//DAST
process.env.VITE_PUBLIC_DAST_SERVER_API =
  process.env.DAST_SERVER_API || "http://localhost:5002"
//Mobile
process.env.VITE_PUBLIC_MOBILE_SERVER_API =
  process.env.MOBILE_SERVER_API || "http://localhost:7000"
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 8080,
    host: true, // allow network access
    allowedHosts: [
      ".ngrok-free.dev", // allow any ngrok free domain
      "localhost",
    ],
    proxy: {
      "/api/dast": {
        target: "https://lawanda-nonabstaining-unreasonably.ngrok-free.dev",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/dast/, ""),
        secure: false, // if HTTPS certificate is invalid
      },
      "/api/v1/easm": {
        target: process.env.VITE_PUBLIC_EASM_SERVER_API,
        changeOrigin: true,
      },
      "/api/v1/dast": {
        target: process.env.VITE_PUBLIC_DAST_SERVER_API,
        changeOrigin: true,
      },
      "/api/v1/mobile": {
        target: process.env.VITE_PUBLIC_MOBILE_SERVER_API,
        changeOrigin: true,
      },
      "/api/mobsf": {
        target: process.env.VITE_PUBLIC_MOBILE_SERVER_API,
        changeOrigin: true,
      },
    },
  },
})
