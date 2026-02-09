import { useState, useEffect } from 'react';
import { apiRequest } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface HealthStatus {
  status: string;
  timestamp?: string;
  message?: string;
}

interface HealthCheckResult {
  gateway: HealthStatus;
  easm: HealthStatus;
  dast: HealthStatus;
  llm: HealthStatus;
}

export const HealthCheck = () => {
  const [healthStatus, setHealthStatus] = useState<HealthCheckResult>({
    gateway: { status: 'unknown' },
    easm: { status: 'unknown' },
    dast: { status: 'unknown' },
    llm: { status: 'unknown' }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        setLoading(true);
        const response = await apiRequest<HealthCheckResult>({
          method: 'GET',
          url: '/api/health'
        });
        setHealthStatus(response.data);   // ✅ use .data
        setError(null);
      } catch (error) {
        setError('Failed to check service health');
        console.error('Error fetching health status:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status: string) => {
    if (status === 'ok') {
      return <Badge className="bg-green-500">OK</Badge>;
    } else if (status === 'error') {
      return <Badge className="bg-red-500">Error</Badge>;
    } else {
      return <Badge className="bg-yellow-500">Unknown</Badge>;
    }
  };

  if (loading) {
    return <div className="p-4">Loading health status...</div>;
  }

  if (error) {
    return <div className="p-4 text-red-500">{error}</div>;
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Service Health Status</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">API Gateway</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              {getStatusBadge(healthStatus.gateway.status)}
              <span className="text-xs text-gray-500">
                {healthStatus.gateway.timestamp ? new Date(healthStatus.gateway.timestamp).toLocaleTimeString() : 'N/A'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">EASM Service</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              {getStatusBadge(healthStatus.easm.status)}
              <span className="text-xs text-gray-500">
                {healthStatus.easm.timestamp ? new Date(healthStatus.easm.timestamp).toLocaleTimeString() : 'N/A'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">DAST Service</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              {getStatusBadge(healthStatus.dast.status)}
              <span className="text-xs text-gray-500">
                {healthStatus.dast.timestamp ? new Date(healthStatus.dast.timestamp).toLocaleTimeString() : 'N/A'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">LLM Service</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              {getStatusBadge(healthStatus.llm.status)}
              <span className="text-xs text-gray-500">
                {healthStatus.llm.timestamp ? new Date(healthStatus.llm.timestamp).toLocaleTimeString() : 'N/A'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
