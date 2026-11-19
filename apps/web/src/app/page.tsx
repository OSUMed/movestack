'use client';

import { Dumbbell } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/authStore';

export default function HomePage() {
  const { session, loading } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!loading && session) router.replace('/exercises');
  }, [loading, session, router]);

  if (loading || session) return null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Dumbbell className="size-10 text-primary" />
      <h1 className="font-heading text-3xl font-semibold">MoveStack</h1>
      <p className="text-muted-foreground">Your movement practice library.</p>
      <div className="mt-2 flex gap-3">
        <Button render={<Link href="/login" />}>Log in</Button>
        <Button variant="outline" render={<Link href="/signup" />}>
          Sign up
        </Button>
      </div>
    </main>
  );
}
