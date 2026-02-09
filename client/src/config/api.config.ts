/**
 * API Configuration
 *
 * This file centralizes all API-related configuration including:
 * - Base URL
 * - API version information
 * - Service-specific endpoints
 * - Default headers and timeout
 */

// Base URL from environment variables
export const API_CONFIG = {
  BASE_URL: "http://localhost:3000/api/v1/mobile", // Correct port and path
};

// API version information
export const API_VERSION = "v1";

// Service-specific endpoints
export const API_ENDPOINTS = {
  EASM: {
    HEALTH: "/api/v1/easm/health",
    DOMAIN_ALL: "/api/v1/easm/domain/all",
    DOMAIN_ADD: "/api/v1/easm/domain",
    DOMAIN_GET: "/api/v1/easm/domain/:domainId",
    DOMAIN_UPDATE: "/api/v1/easm/domain/:domainId",
    DOMAIN_DELETE: "/api/v1/easm/domain/:domainId",
    ACTIVE_SCAN: "/api/v1/easm/active-scan",
    STOP_SCAN: "/api/v1/easm/stop-scan",
    CHECK_DOMAIN: "/api/v1/easm/check-domain",
  },
  AUTH: {
    LOGIN: "/api/v1/auth/login",
    REGISTER: "/api/v1/auth/register",
    LOGOUT: "/api/v1/auth/logout",
    REFRESH: "/api/v1/auth/refresh",
  },
  USER: {
    PROFILE: "/api/v1/user/profile",
    SETTINGS: "/api/v1/user/settings",
  },
};

// Default request timeout in milliseconds
export const DEFAULT_TIMEOUT = 30000; // 30 seconds

// Default request headers
export const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
};
