'use client';

import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useHealth } from '@/hooks/useHealth';
import styles from './HealthStatus.module.css';

/** Shows whether the browser can reach the NestJS API (GET /health). */
export function HealthStatus() {
  const { isPending, isError, failureCount, refetch, isFetching } = useHealth();

  if (isPending) {
    return (
      <div className={styles.status} role="status">
        <CircularProgress size={16} />
        <Typography variant="body2" color="text.secondary">
          {failureCount === 0
            ? 'Connecting to API...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Typography>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.status} role="status">
        <Chip label="API unreachable" color="error" variant="outlined" />
        <Button
          size="small"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.status} role="status">
      <Chip label="API connected" color="success" variant="outlined" />
    </div>
  );
}
