'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useTourStore } from '@/stores/tourStore';

/** `?tour=1` reliably starts the product tour, for demos - this
 * intentionally bypasses the Settings "enabled" toggle, same as a user
 * explicitly clicking "Take a Tour" would. Needs its own Suspense boundary
 * (see AppShell) because useSearchParams requires one in the App Router. */
export function TourQueryStarter() {
  const searchParams = useSearchParams();
  const start = useTourStore((s) => s.start);
  const triggered = useRef(false);

  useEffect(() => {
    if (triggered.current || searchParams.get('tour') !== '1') return;
    triggered.current = true;
    start();
  }, [searchParams, start]);

  return null;
}
