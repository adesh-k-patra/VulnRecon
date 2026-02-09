export const KEYCLOAK_CONFIG = {
  realm: import.meta.env.KEYCLOAK_REALM,
  authServerUrl: import.meta.env.KEYCLOAK_AUTH_SERVER_URL,
  clientId: import.meta.env.KEYCLOAK_CLIENT_ID,
  clientSecret: import.meta.env.KEYCLOAK_CLIENT_SECRET,
  redirectUri: `${window.location.origin}/`,
}

export interface KeycloakUser {
  sub: string
  preferred_username: string
  given_name?: string
  family_name?: string
  email?: string
  realm_access?: {
    roles: string[]
  }
  exp?: number
  iat?: number
}
