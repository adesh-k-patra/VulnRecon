import React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LoadingSpinner } from "@/components/LoadingSpinner"
import { useKeycloak } from "@/auth/KeycloakContext"

export const LoginStatus: React.FC = () => {
  const { isAuthenticated, user, login, logout, loading } = useKeycloak()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-96">
          <CardHeader>
            <CardTitle className="text-center">Welcome to T-TAS</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-muted-foreground">
              Please login with your Keycloak account to continue
            </p>
            <Button onClick={login} className="w-full">
              Login with Keycloak
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-4">
      <Card className="max-w-md mx-auto">
        <CardHeader>
          <CardTitle>Welcome, {user?.preferred_username}!</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p>
              <strong>Username:</strong> {user?.preferred_username}
            </p>
            <p>
              <strong>Email:</strong> {user?.email || "Not provided"}
            </p>
            <p>
              <strong>Name:</strong> {user?.given_name} {user?.family_name}
            </p>
            <p>
              <strong>User ID:</strong> {user?.sub}
            </p>
            {user?.realm_access?.roles && (
              <div>
                <strong>Roles:</strong>
                <ul className="list-disc list-inside ml-4">
                  {user.realm_access.roles.map((role) => (
                    <li key={role}>{role}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Button onClick={logout} variant="outline" className="w-full">
            Logout
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
