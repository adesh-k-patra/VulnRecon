import { Toaster } from "@/components/ui/toaster"
import { Toaster as Sonner } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { ThemeProvider } from "@/features/easmV2/components/theme/ThemeProvider"
import Index from "./pages/Index"
import Dashboard from "./pages/Dashboard"
import Scan from "./pages/Scan"
import ScanResults from "./pages/ScanResults"
import Assessment from "./pages/Assessment"
import NotFound from "./pages/NotFound"
import "./EASMAppV2.css"
import Layout from "./layout/Layout"
import Vulnerabilities from "./pages/Vulnerabilities"

const queryClient = new QueryClient()

export default function EASMAppV2() {
  return (
    <div className="easm-v2-app">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light" storageKey="easm-ui-theme">
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Index />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/scan" element={<Scan />} />
                <Route path="/scan/:scanId/results" element={<ScanResults />} />
                <Route path="/assessment" element={<Assessment />} />
                <Route path="/vulnerabilities" element={<Vulnerabilities />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </div>
  )
}
