import React from "react"
import { useKeycloak } from "@/auth/KeycloakContext"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { User, LogOut } from "lucide-react"

export const DevUserHeader: React.FC = () => {
  const { user, logout, isAuthenticated } = useKeycloak()
  console.log("here")
  console.log(user)
  console.log(logout)
  console.log(isAuthenticated)

  if (!isAuthenticated || !user) {
    return null
  }

  return (
    <Card className="mb-4 border-orange-200 bg-orange-50">
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-orange-600" />
              <Badge
                variant="outline"
                className="bg-orange-100 text-orange-800 border-orange-300"
              >
                DEV MODE
              </Badge>
            </div>
            <div className="text-sm">
              <span className="font-medium text-orange-900">
                {user.preferred_username || user.email}
              </span>
              {user.email && user.preferred_username && (
                <span className="text-orange-700 ml-2">({user.email})</span>
              )}
              {user.given_name && user.family_name && (
                <span className="text-orange-700 ml-2">
                  - {user.given_name} {user.family_name}
                </span>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={logout}
            className="border-orange-300 text-orange-700 hover:bg-orange-100"
          >
            <LogOut className="h-3 w-3 mr-1" />
            Logout
          </Button>
        </div>
        {user.realm_access?.roles && user.realm_access.roles.length > 0 && (
          <div className="mt-2 text-xs text-orange-700">
            <span className="font-medium">Roles: </span>
            {user.realm_access.roles
              .filter((role) => !role.startsWith("default-"))
              .join(", ")}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
