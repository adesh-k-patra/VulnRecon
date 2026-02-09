import { BrowserRouter as Router, Routes, Route } from "react-router-dom"
import Landing from "@/components/landing"
import { KeycloakProvider, useKeycloak } from "./auth/KeycloakContext"
import { LoginStatus } from "./components/LoginStatus"
import { DevUserHeader } from "./components/DevUserHeader"
import EASMAppV2 from "./features/easmV2/EASMAppV2"

function ProtectedRoutes() {
  const { isAuthenticated, loading } = useKeycloak()

  if (loading) {
    return <div>Loading...</div>
  }

  if (!isAuthenticated) {
    return <LoginStatus />
  }

  return (
    <Router>
      <div className="min-h-screen">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/easmV2/*" element={<EASMAppV2 />} />
        </Routes>
      </div>
    </Router>
  )
}

export default function App() {
  return <ProtectedRoutes />
}
