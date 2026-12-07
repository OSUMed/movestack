import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import TodayPage from './page';
import { useAuthStore } from '@/stores/authStore';
import { useFocusStore } from '@/stores/focusStore';
import { celebrateCompletion, celebrateMilestone } from '@/lib/celebrate';
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));
vi.mock('@/lib/celebrate', () => ({
  celebrateCompletion: vi.fn(),
  celebrateMilestone: vi.fn(),
  originFromEvent: vi.fn(),
}));
const exercise = {
  id: 'hip',
  name: 'Hip CARs',
  notes: 'Slow circles',
  metadata: {},
  priority: 3,
  targetPerWeek: 0,
};
let scheduled: boolean, logs: { id: string; performedAt: string }[];
let dayStatus: 'not_started' | 'active' | 'completed';
let overview: unknown;
let requests: unknown[];
const dayState = () => ({
  behavioralDate: '2026-12-07',
  status: dayStatus,
  dayResetHour: 4,
  resetsAt: '2099-01-01T04:00:00Z',
});
beforeEach(() => {
  vi.clearAllMocks();
  scheduled = true;
  logs = [];
  dayStatus = 'not_started';
  overview = null;
  requests = [];
  useAuthStore.setState({
    session: { user: { id: 'owner' } } as Session,
    loading: false,
  });
  useFocusStore.getState().clearBasket();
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
      if (init.method === 'POST' && path === '/practice/logs') {
        const log = {
          id: crypto.randomUUID(),
          performedAt: new Date().toISOString(),
        };
        logs.unshift(log);
        return Response.json([{ ...log, exerciseId: exercise.id }]);
      }
      if (init.method === 'DELETE' && path.startsWith('/practice/logs/')) {
        logs = logs.filter((l) => l.id !== path.split('/').pop());
        return new Response(null, { status: 204 });
      }
      if (path === '/day') return Response.json(dayState());
      if (init.method === 'POST' && path === '/day/start') {
        dayStatus = 'active';
        return Response.json(dayState());
      }
      if (path === '/practice/collection-progress') return Response.json([]);
      if (path === '/foundations/overview' && overview)
        return Response.json(overview);
      if (init.method === 'POST' && path === '/practice/today') {
        requests.push(JSON.parse(init.body as string));
        return Response.json([]);
      }
      if (path === '/exercises') return Response.json([exercise]);
      if (path === '/practice/today')
        return Response.json(
          scheduled
            ? [
                {
                  id: 'scheduled-hip',
                  exerciseId: 'hip',
                  position: 0,
                  exercise,
                },
              ]
            : [],
        );
      if (path === '/practice/stats')
        return Response.json([
          {
            exerciseId: 'hip',
            todayLogs: logs,
            count14: logs.length,
            count28: logs.length,
          },
        ]);
      throw Error('Unexpected request ' + path);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <TodayPage />
      </QueryClientProvider>,
    ),
  };
}
it('shows scheduled exercises in the top Focus preview immediately', async () => {
  setup();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add Hip CARs to Focus Basket' }),
  );
  const preview = screen.getByRole('region', {
    name: 'Selected to be in Focus',
  });
  expect(
    within(preview).getByRole('link', { name: 'Hip CARs' }),
  ).toBeInTheDocument();
  fireEvent.click(
    within(preview).getByRole('button', {
      name: 'Remove Hip CARs from Focus Basket',
    }),
  );
  expect(
    screen.queryByRole('region', { name: 'Selected to be in Focus' }),
  ).not.toBeInTheDocument();
});
it('shows persisted unscheduled completions in a collapsed completed section', async () => {
  scheduled = false;
  logs = [{ id: 'focus-log', performedAt: new Date().toISOString() }];
  setup();
  const summary = await screen.findByText('Completed today (1)');
  const details = summary.closest('details');
  expect(details).not.toHaveAttribute('open');
  fireEvent.click(summary);
  await screen.findByRole('link', { name: 'Hip CARs' });
  expect(screen.getByText('1 completion today')).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Undo latest completion for Hip CARs' }),
  );
  await waitFor(() =>
    expect(screen.queryByText('Completed today (1)')).not.toBeInTheDocument(),
  );
  expect(celebrateMilestone).not.toHaveBeenCalled();
});
it('does not celebrate loading or remounting a fully completed schedule', async () => {
  logs = [{ id: 'existing-log', performedAt: new Date().toISOString() }];
  const view = setup();
  await waitFor(() =>
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100',
    ),
  );
  await view.client.invalidateQueries({ queryKey: ['practice'] });
  expect(celebrateMilestone).not.toHaveBeenCalled();
  view.unmount();
  setup();
  await waitFor(() =>
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100',
    ),
  );
  expect(celebrateMilestone).not.toHaveBeenCalled();
  expect(celebrateCompletion).not.toHaveBeenCalled();
});
it('celebrates one milestone per successful crossing, including after undo', async () => {
  const view = setup();
  const complete = await screen.findByRole('button', { name: '✓ Complete' });
  await waitFor(() => expect(complete).toBeEnabled());
  fireEvent.click(complete);
  await waitFor(() => expect(celebrateMilestone).toHaveBeenCalledTimes(1));
  expect(celebrateCompletion).not.toHaveBeenCalled();
  await view.client.invalidateQueries({ queryKey: ['practice'] });
  expect(celebrateMilestone).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Do again' }));
  await waitFor(() => expect(celebrateCompletion).toHaveBeenCalledTimes(1));
  expect(celebrateMilestone).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: /^Undo latest$/ }));
  await waitFor(() => expect(logs).toHaveLength(1));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /^Undo latest$/ })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: /^Undo latest$/ }));
  await screen.findByRole('button', { name: '✓ Complete' });
  fireEvent.click(screen.getByRole('button', { name: '✓ Complete' }));
  await waitFor(() => expect(celebrateMilestone).toHaveBeenCalledTimes(2));
});

it('starts the day from the day panel and shows what is up next', async () => {
  setup();
  expect(
    await screen.findByText('Start your day when you’re ready.'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Start day/ }));
  expect(await screen.findByText('Up next: Hip CARs')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining('/day/start'),
    expect.objectContaining({ method: 'POST' }),
  );
});

it('suggests Foundation workouts and adds only what is not already on Today', async () => {
  overview = {
    installed: true,
    collections: [
      { key: 'hips', collectionId: 'c-hips', name: 'Hips', covered: false },
    ],
    recommendations: [
      {
        workoutId: 'w1',
        name: 'Hip Reset',
        exerciseCount: 2,
        exerciseIds: ['hip', 'squat'],
        collectionKeys: ['hips'],
        reason: 'Hips not practiced this week',
      },
    ],
  };
  setup();
  expect(await screen.findByText('Hip Reset')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Hips' })).toHaveAttribute(
    'href',
    '/collections/detail?id=c-hips',
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Add Hip Reset to Today' }),
  );
  await waitFor(() =>
    expect(requests).toContainEqual(
      expect.objectContaining({ exerciseIds: ['squat'] }),
    ),
  );
});
