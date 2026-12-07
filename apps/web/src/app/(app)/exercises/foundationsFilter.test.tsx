import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import ExercisesPage from './page';
import { useAuthStore } from '@/stores/authStore';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));
const exercise = (id: string, name: string, collection: string) => ({
  id,
  name,
  priority: 3,
  targetPerWeek: 0,
  metadata: {},
  collectionExercises: [{ collection: { id: collection, name: collection } }],
});
beforeEach(() => {
  useAuthStore.setState({
    session: { user: { id: 'owner' } } as Session,
    loading: false,
  });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === '/exercises')
        return Response.json([
          exercise('a', 'Toe yoga', 'Feet'),
          exercise('b', 'Bicep curl', 'Arms'),
        ]);
      if (path === '/collections')
        return Response.json([
          {
            id: 'Feet',
            name: 'Feet',
            metadata: { foundation: { pack: 'foundations' } },
          },
          { id: 'Arms', name: 'Arms', metadata: {} },
        ]);
      return Response.json([]);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('narrows the library to Foundation exercises from the Foundations pill', async () => {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ExercisesPage />
    </QueryClientProvider>,
  );
  await screen.findByRole('link', { name: 'Bicep curl' });
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Foundations',
      exact: true,
    } as never),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('link', { name: 'Bicep curl' }),
    ).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('link', { name: 'Toe yoga' })).toBeInTheDocument();
});
