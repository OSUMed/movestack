import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';

export interface HealthResponse {
  status: 'ok';
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) =>
      apiClient.get<HealthResponse>('/health', { signal }),
    refetchInterval: 60_000,
  });
}
