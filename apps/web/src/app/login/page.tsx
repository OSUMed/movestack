'use client';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/services/supabaseClient';

/** Minimal functional login - no design pass yet. */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setSubmitting(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    router.push('/');
  }

  return (
    <Stack
      component="main"
      sx={{ maxWidth: 360, mx: 'auto', mt: 8, p: 2, gap: 2 }}
    >
      <Typography variant="h5" component="h1">
        Log in to MoveStack
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <form onSubmit={(e) => void handleSubmit(e)}>
        <Stack sx={{ gap: 2 }}>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            fullWidth
          />
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </Button>
        </Stack>
      </form>
    </Stack>
  );
}
