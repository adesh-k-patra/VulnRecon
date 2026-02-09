import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react"
import { jwtDecode } from "jwt-decode"
import { KEYCLOAK_CONFIG, KeycloakUser } from "./KeycloakConfig"

interface KeycloakContextType {
  isAuthenticated: boolean
  user: KeycloakUser | null
  token: string | null
  login: () => void
  logout: () => void
  loading: boolean
}

const KeycloakContext = createContext<KeycloakContextType | undefined>(
  undefined
)

interface KeycloakProviderProps {
  children: ReactNode
}

export const KeycloakProvider: React.FC<KeycloakProviderProps> = ({
  children,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState<KeycloakUser | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAuthentication()
  }, [])

  const checkAuthentication = async () => {
    try {
      // Check if code is there in URL
      const urlParams = new URLSearchParams(window.location.search)
      const code = urlParams.get("code")

      if (code) {
        await exchangeCodeForToken(code)
        // Clean the url
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        )
      } else {
        // Check if we have a stored token
        const storedToken = localStorage.getItem("keycloak_token")
        if (storedToken) {
          await validateToken(storedToken)
        }
      }
    } catch (error) {
      console.error("Authentication check failed:", error)
    } finally {
      setLoading(false)
    }
  }

  const exchangeCodeForToken = async (code: string) => {
    try {
      const tokenEndpoint = `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/token`

      const params = new URLSearchParams()
      params.append("grant_type", "authorization_code")
      params.append("client_id", KEYCLOAK_CONFIG.clientId)
      params.append("client_secret", KEYCLOAK_CONFIG.clientSecret)
      params.append("code", code)
      params.append("redirect_uri", KEYCLOAK_CONFIG.redirectUri)

      const response = await fetch(tokenEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error("Token exchange error response:", errorText)
        throw new Error(
          `Failed to exchange code for token: ${response.status} - ${errorText}`
        )
      }

      const tokenData = await response.json()

      localStorage.setItem("keycloak_token", tokenData.access_token)
      setToken(tokenData.access_token)

      const userInfo = jwtDecode<KeycloakUser>(tokenData.access_token)
      setUser(userInfo)
      setIsAuthenticated(true)

      // console
      console.log("Keycloak User Authenticated:", userInfo)
    } catch (error) {
      console.error("Failed to exchange code for token:", error)
      throw error
    }
  }

  const validateToken = async (accessToken: string) => {
    try {
      const userInfo = jwtDecode<KeycloakUser>(accessToken)

      // Check if token is expired
      const currentTime = Math.floor(Date.now() / 1000)
      if (userInfo.exp && userInfo.exp < currentTime) {
        localStorage.removeItem("keycloak_token")
        return
      }

      setToken(accessToken)
      setUser(userInfo)
      setIsAuthenticated(true)

      // console
      console.log("Keycloak User Validated:", userInfo)
    } catch (error) {
      console.error("Token validation failed:", error)
      localStorage.removeItem("keycloak_token")
    }
  }

  // const parseJwtToken = (token: string): KeycloakUser => {
  //   try {
  //     const base64Url = token.split(".")[1]
  //     const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/")
  //     const jsonPayload = decodeURIComponent(
  //       atob(base64)
  //         .split("")
  //         .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
  //         .join("")
  //     )
  //     return JSON.parse(jsonPayload)
  //   } catch (error) {
  //     console.error("Failed to parse JWT token:", error)
  //     throw error
  //   }
  // }

  const login = () => {
    const authUrl = `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/auth`
    const params = new URLSearchParams({
      client_id: KEYCLOAK_CONFIG.clientId,
      redirect_uri: KEYCLOAK_CONFIG.redirectUri,
      response_type: "code",
      scope: "openid profile email",
    })

    window.location.href = `${authUrl}?${params.toString()}`
  }

  const logout = () => {
    localStorage.removeItem("keycloak_token")
    setIsAuthenticated(false)
    setUser(null)
    setToken(null)

    const logoutUrl = `${KEYCLOAK_CONFIG.authServerUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/logout`
    const params = new URLSearchParams({
      client_id: KEYCLOAK_CONFIG.clientId,
      post_logout_redirect_uri: KEYCLOAK_CONFIG.redirectUri,
    })

    window.location.href = `${logoutUrl}?${params.toString()}`
  }

  return (
    <KeycloakContext.Provider
      value={{
        isAuthenticated,
        user,
        token,
        login,
        logout,
        loading,
      }}
    >
      {children}
    </KeycloakContext.Provider>
  )
}

export const useKeycloak = (): KeycloakContextType => {
  const context = useContext(KeycloakContext)
  if (context === undefined) {
    throw new Error("useKeycloak must be used within a KeycloakProvider")
  }
  return context
}
