'use client';

import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useHealth } from '@/hooks/useHealth';

/** Shows whether the browser can reach the NestJS API (GET /health). */
export function HealthStatus() {
  const { isPending, isError, failureCount, refetch, isFetching } = useHealth();

  if (isPending) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" />
        {failureCount === 0
          ? 'Connecting to API...'
          : 'API is waking up. The free tier can take up to a minute.'}
      </div>
    );
  }

  if (isError) {
    return (
      <div role="status" className="flex items-center gap-2">
        <Badge variant="destructive">API unreachable</Badge>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div role="status">
      <Badge className="bg-primary/15 text-primary" variant="secondary">
        API connected
      </Badge>
    </div>
  );
}
