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
import TodayPage from '../today/page';
import { NavigationShortcuts } from '@/components/layout/NavigationShortcuts';
import { useAuthStore } from '@/stores/authStore';
import { useFocusStore } from '@/stores/focusStore';
const { router } = vi.hoisted(() => ({ router: { push: vi.fn() } }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));
vi.mock('@/lib/celebrate', () => ({
  celebrateCompletion: vi.fn(),
  celebrateMilestone: vi.fn(),
  originFromEvent: vi.fn(),
}));
let requests: { path: string; body: unknown }[];
beforeEach(() => {
  requests = [];
  router.push.mockClear();
  useFocusStore.getState().clearBasket();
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
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      if (init.method === 'POST') {
        requests.push({ path, body: JSON.parse(init.body as string) });
        return new Response(JSON.stringify([]));
      }
      return new Response(
        JSON.stringify(
          path === '/exercises'
            ? [
                {
                  id: 'exercise-1',
                  name: 'Hip CARs',
                  priority: 3,
                  targetPerWeek: 0,
                  metadata: {},
                  collectionExercises: [],
                },
              ]
            : path === '/day'
              ? {
                  behavioralDate: '2026-12-07',
                  status: 'active',
                  dayResetHour: 4,
                  resetsAt: '2099-01-01T04:00:00Z',
                }
              : [],
        ),
      );
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function setup() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <NavigationShortcuts />
      <ExercisesPage />
    </QueryClientProvider>,
  );
  const link = await screen.findByRole('link', { name: 'Hip CARs' });
  fireEvent.click(link, { ctrlKey: true });
  await screen.findByText('1 selected');
}
it('T schedules the existing selection', async () => {
  await setup();
  fireEvent.keyDown(window, { key: 't' });
  await waitFor(() =>
    expect(requests).toContainEqual({
      path: '/practice/today',
      body: expect.objectContaining({ exerciseIds: ['exercise-1'] }),
    }),
  );
});
it('F adds to the existing Focus basket', async () => {
  await setup();
  fireEvent.keyDown(window, { key: 'f' });
  expect(useFocusStore.getState().basketIds).toEqual(['exercise-1']);
});
it.each(['metaKey', 'ctrlKey'])(
  '%s Enter logs selected practice',
  async (modifier) => {
    await setup();
    fireEvent.keyDown(window, { key: 'Enter', [modifier]: true });
    await waitFor(() =>
      expect(requests).toContainEqual({
        path: '/practice/logs',
        body: expect.objectContaining({
          exerciseIds: ['exercise-1'],
          requestId: expect.any(String),
        }),
      }),
    );
  },
);
it('G T navigates without scheduling the selection', async () => {
  await setup();
  fireEvent.keyDown(window, { key: 'g' });
  fireEvent.keyDown(window, { key: 't' });
  expect(router.push).toHaveBeenCalledWith('/today');
  expect(requests).toEqual([]);
  expect(screen.getByText('1 selected')).toBeInTheDocument();
});
it('ignores action keys in search and dialogs', async () => {
  await setup();
  fireEvent.keyDown(screen.getByPlaceholderText('Search exercises...'), {
    key: 't',
  });
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  document.body.append(dialog);
  fireEvent.keyDown(window, { key: 'f' });
  dialog.remove();
  expect(requests).toEqual([]);
  expect(useFocusStore.getState().basketIds).toEqual([]);
});

it('shows unscheduled Focus basket exercises on Today and removes them live', async () => {
  useFocusStore.getState().addToBasket('exercise-1');
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TodayPage />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('link', { name: 'Hip CARs' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: 'Selected to be in Focus' }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove Hip CARs from Focus Basket' }),
  );
  expect(
    screen.queryByRole('region', { name: 'Selected to be in Focus' }),
  ).not.toBeInTheDocument();
  expect(requests).toEqual([]);
});
