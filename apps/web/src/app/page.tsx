import Typography from '@mui/material/Typography';
import { HealthStatus } from '@/components/HealthStatus/HealthStatus';
import styles from './page.module.css';

export default function HomePage() {
  return (
    <main className={styles.main}>
      <Typography variant="h2" component="h1">
        MoveStack
      </Typography>
      <Typography variant="h6" component="p" color="text.secondary">
        Your movement practice library.
      </Typography>
      <HealthStatus />
    </main>
  );
}
