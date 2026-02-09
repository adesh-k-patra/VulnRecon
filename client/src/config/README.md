# API Configuration

This directory contains configuration files for the application's API integration.

## API Gateway Configuration

The application uses a centralized API Gateway approach for all microservices. This provides several benefits:

1. **Centralized Configuration**: All API endpoints are defined in one place
2. **Consistent Authentication**: Authentication is handled at the gateway level
3. **Simplified Client Code**: Frontend components don't need to know the specific service URLs
4. **Easier Maintenance**: When service URLs change, only the configuration needs to be updated

## API Structure

The API follows this structure:
- Base URL: `http://localhost:3000` (configurable via environment variables)
- API Version: `v1`
- Service Paths: `/api/v1/{service-name}` (e.g., `/api/v1/easm`)
- Health Endpoints: `/api/v1/{service-name}/health` (e.g., `/api/v1/easm/health`)
- API Gateway Health: `/health`

## Files

- `api.config.ts`: Contains the API Gateway URL and service-specific endpoints
- `README.md`: This documentation file

## Usage

### In Components

```tsx
import { api } from '@/utils/api';

// Example: Fetching data from the EASM service
const fetchData = async () => {
  try {
    const response = await api.easm.get(api.easm.endpoints.DOMAIN_ALL);
    // Process response data
  } catch (error) {
    // Handle error
  }
};

// Example: Sending data to the DAST service
const startScan = async (data) => {
  try {
    const response = await api.dast.post(api.dast.endpoints.START_SCAN, data);
    // Process response
  } catch (error) {
    // Handle error
  }
};

// Example: Checking service health
import { checkHealth } from '@/utils/api';

const checkServices = async () => {
  const health = await checkHealth();
  console.log('API Gateway health:', health.gateway);
  console.log('EASM service health:', health.easm);
  // etc.
};
```

### Environment Variables

The API Gateway URL is configured using environment variables:

- `VITE_API_URL`: The base URL for the API Gateway (e.g., `http://localhost:3000`)

## Adding New Services

To add a new service:

1. Add the service endpoints to `api.config.ts`
2. Add the service client to `src/utils/api.ts`
3. Use the new client in your components

## Best Practices

1. Always use the API utility functions instead of direct axios calls
2. Keep service-specific logic in the appropriate service directories
3. Use TypeScript types for API requests and responses
4. Handle errors consistently across the application
5. Use the health check endpoints to monitor service status 