'use client';

import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { HealthStatus } from '@/components/HealthStatus/HealthStatus';
import { useExercises, useCollections, useWorkouts } from '@/hooks/useLibrary';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import styles from './page.module.css';

function LibrarySection<
  T extends { id: string; name: string; description: string | null },
>({
  title,
  query,
}: {
  title: string;
  query: { data?: T[]; isLoading: boolean; isError: boolean };
}) {
  return (
    <Stack sx={{ width: '100%', maxWidth: 480, textAlign: 'left', gap: 1 }}>
      <Typography variant="h6" component="h2">
        {title} {query.data ? `(${query.data.length})` : ''}
      </Typography>
      {query.isLoading && <CircularProgress size={20} />}
      {query.isError && <Typography color="error">Failed to load.</Typography>}
      {query.data && (
        <List dense>
          {query.data.map((item) => (
            <ListItem key={item.id} disableGutters>
              <ListItemText primary={item.name} secondary={item.description} />
            </ListItem>
          ))}
          {query.data.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Nothing here yet.
            </Typography>
          )}
        </List>
      )}
    </Stack>
  );
}

export default function HomePage() {
  const { session, loading } = useAuthStore();
  const exercises = useExercises();
  const collections = useCollections();
  const workouts = useWorkouts();

  return (
    <main className={styles.main}>
      <Typography variant="h2" component="h1">
        MoveStack
      </Typography>
      <Typography variant="h6" component="p" color="text.secondary">
        Your movement practice library.
      </Typography>
      <HealthStatus />

      {loading ? (
        <CircularProgress size={20} sx={{ mt: 2 }} />
      ) : session ? (
        <Stack sx={{ alignItems: 'center', gap: 3, mt: 2, width: '100%' }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Typography variant="body2">
              Logged in as {session.user.email}
            </Typography>
            <Button size="small" onClick={() => void supabase.auth.signOut()}>
              Log out
            </Button>
          </Stack>
          <LibrarySection title="Exercises" query={exercises} />
          <LibrarySection title="Collections" query={collections} />
          <LibrarySection title="Workouts" query={workouts} />
        </Stack>
      ) : (
        <Button
          component={Link}
          href="/login"
          variant="contained"
          sx={{ mt: 2 }}
        >
          Log in
        </Button>
      )}
    </main>
  );
}
