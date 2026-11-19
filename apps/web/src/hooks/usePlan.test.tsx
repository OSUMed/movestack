import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useCreatePlanItem, usePlan } from './usePlan';

vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

beforeEach(() => {
  useAuthStore.setState({
    session: { user: { id: 'owner' } } as Session,
    loading: false,
  });
});

afterEach(() => vi.unstubAllGlobals());

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function useTestPlan() {
  return {
    list: usePlan('2026-01-01', '2026-01-05'),
    create: useCreatePlanItem(),
  };
}

it('optimistically adds the new item before the request resolves, then reconciles with the server response', async () => {
  let resolvePost!: (value: Response) => void;
  const postPromise = new Promise<Response>((resolve) => {
    resolvePost = resolve;
  });
  const created = {
    id: 'srv-1',
    ownerId: 'owner',
    date: '2026-01-02',
    targetType: 'exercise',
    targetId: 'ex-1',
    position: 0,
    createdAt: '2026-01-02T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    exercise: { id: 'ex-1', name: 'Goblet Squat' },
  };
  // The GET mock reflects what the POST "persisted" - just like a real
  // server - so the post-settle refetch has something to reconcile with.
  let persisted = false;

  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return postPromise;
      return Promise.resolve(Response.json(persisted ? [created] : []));
    }),
  );

  const { result } = renderHook(() => useTestPlan(), { wrapper });

  await waitFor(() => expect(result.current.list.data).toEqual([]));

  act(() => {
    result.current.create.mutate({
      date: '2026-01-02',
      targetType: 'exercise',
      targetId: 'ex-1',
      label: 'Goblet Squat',
    });
  });

  // Optimistic: the card is there immediately, before the network settles.
  await waitFor(() => expect(result.current.list.data).toHaveLength(1));
  expect(result.current.list.data?.[0].exercise?.name).toBe('Goblet Squat');
  expect(result.current.list.data?.[0].date).toBe('2026-01-02');

  act(() => {
    persisted = true;
    resolvePost(Response.json(created));
  });

  await waitFor(() =>
    expect(result.current.list.data?.some((i) => i.id === 'srv-1')).toBe(true),
  );
  expect(result.current.list.data).toHaveLength(1);
});

it('rolls back the optimistic add if the request fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST')
        return Promise.resolve(new Response('fail', { status: 500 }));
      return Promise.resolve(Response.json([]));
    }),
  );

  const { result } = renderHook(() => useTestPlan(), { wrapper });
  await waitFor(() => expect(result.current.list.data).toEqual([]));

  act(() => {
    result.current.create.mutate({
      date: '2026-01-02',
      targetType: 'exercise',
      targetId: 'ex-1',
      label: 'Goblet Squat',
    });
  });

  await waitFor(() => expect(result.current.create.isError).toBe(true));
  expect(result.current.list.data).toEqual([]);
});
