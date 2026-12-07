import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitForElementToBeRemoved,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import AnalyticsPage from './page';
import { useAnalyticsPrefsStore } from '@/stores/analyticsPrefsStore';
import { useAuthStore } from '@/stores/authStore';
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));
const exercise = (exerciseId: string, name: string) => ({
  exerciseId,
  name,
  priority: 3,
  targetPerWeek: 2,
  sleeping: false,
  expected: 4,
  current: 1,
  previous: 0,
  delta: 1,
  pace: 'behind',
  goalFulfillment: 25,
  previousGoalFulfillment: 0,
  insufficientHistory: false,
});
const collection = (id: string, name: string) => ({
  id,
  name,
  exerciseCount: 1,
  weeklyTarget: 2,
  expected: 4,
  activeDays: 1,
  score: 25,
  previousScore: 0,
  deltaPp: 25,
});
beforeEach(() => {
  localStorage.clear();
  useAnalyticsPrefsStore.setState({ spotlight: {}, collectionOrder: {} });
  useAuthStore.setState({
    session: { user: { id: 'owner' } } as Session,
    loading: false,
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === '/practice/analytics')
        return Response.json({
          days: 14,
          exercises: [
            exercise('e-hip', 'Hip CARs'),
            exercise('e-calf', 'Calf raises'),
          ],
          collections: [
            collection('c-hips', 'Hips'),
            collection('c-feet', 'Feet'),
          ],
        });
      if (path === '/exercises')
        return Response.json([
          {
            id: 'e-hip',
            name: 'Hip CARs',
            collectionExercises: [
              { collection: { id: 'c-hips', name: 'Hips' } },
            ],
          },
          {
            id: 'e-calf',
            name: 'Calf raises',
            collectionExercises: [
              { collection: { id: 'c-feet', name: 'Feet' } },
            ],
          },
        ]);
      return Response.json([]);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AnalyticsPage />
    </QueryClientProvider>,
  );
}

it('narrows to starred collections and their exercises, and remembers them', async () => {
  setup();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add Hips to Spotlight' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Spotlight' }));
  expect(screen.getByRole('link', { name: 'Hip CARs' })).toBeInTheDocument();
  // The row animates out before it leaves the document.
  await waitForElementToBeRemoved(() =>
    screen.queryByRole('link', { name: 'Calf raises' }),
  );
  // The Feet collection card is hidden (its filter pill stays).
  expect(screen.queryByRole('link', { name: /^Feet/ })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^Hips/ })).toBeInTheDocument();
  expect(useAnalyticsPrefsStore.getState().spotlight.owner).toEqual({
    exercises: [],
    collections: ['c-hips'],
  });
});

it('opens on Spotlight when something is already starred', async () => {
  useAnalyticsPrefsStore.setState({
    spotlight: { owner: { exercises: ['e-calf'], collections: [] } },
  });
  setup();
  expect(
    await screen.findByRole('link', { name: 'Calf raises' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Hip CARs' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View all' }));
  expect(screen.getByRole('link', { name: 'Hip CARs' })).toBeInTheDocument();
});

it('saves a custom collection order from Arrange', async () => {
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Arrange' }));
  fireEvent.click(screen.getByRole('button', { name: 'Move Hips up' }));
  expect(useAnalyticsPrefsStore.getState().collectionOrder.owner).toEqual([
    'c-hips',
    'c-feet',
  ]);
});

it('switches to the practice calendar', async () => {
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Calendar' }));
  expect(
    await screen.findByRole('button', { name: 'Back to today' }),
  ).toBeInTheDocument();
});
