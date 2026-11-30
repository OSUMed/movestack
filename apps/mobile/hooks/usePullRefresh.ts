import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

/** Refresh the active queries that supply the surface, preserving its local state. */
export function usePullRefresh(...keys: string[]) {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.all(
        keys.map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    } finally {
      setRefreshing(false);
    }
  }

  return { refreshing, onRefresh };
}
