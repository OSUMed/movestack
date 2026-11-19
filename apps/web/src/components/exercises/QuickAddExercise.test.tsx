import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { useAuthStore } from '@/stores/authStore';
import { QuickAddExercise } from './QuickAddExercise';
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));
let failCreate: boolean, failAttach: boolean;
let posts: { path: string; body: Record<string, unknown> }[];
beforeEach(() => {
  failCreate = false;
  failAttach = false;
  posts = [];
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
        const body = JSON.parse(init.body as string);
        posts.push({ path, body });
        if (path === '/exercises')
          return new Response(
            JSON.stringify({ id: 'new-' + posts.length, ...body }),
            { status: failCreate ? 500 : 200 },
          );
        return new Response('{}', { status: failAttach ? 500 : 200 });
      }
      return new Response(
        JSON.stringify(
          path === '/collections'
            ? [{ id: 'collection-1', name: 'Mobility' }]
            : { exercises: [] },
        ),
      );
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup() {
  const added = vi.fn();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <QuickAddExercise onAdded={added} />
    </QueryClientProvider>,
  );
  return added;
}
it('creates five consecutive exercises from name alone, resetting and refocusing', async () => {
  const added = setup();
  for (let i = 0; i < 5; i++) {
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Exercise ' + i },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Quick Add Exercise' }));
    await waitFor(() => expect(added).toHaveBeenCalledTimes(i + 1));
    expect(screen.getByLabelText('Name')).toHaveValue('');
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus());
  }
  expect(posts).toHaveLength(5);
  expect(posts[0].body).toMatchObject({
    frequency: 'as_needed',
    targetPerWeek: 0,
    priority: 3,
  });
});
it('retains details across collapse, saves cues and selected collection relationships', async () => {
  const added = setup();
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Hip CARs' },
  });
  fireEvent.change(screen.getByLabelText('Coaching cue'), {
    target: { value: 'Keep hips level' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'More details' }));
  fireEvent.change(screen.getByLabelText('Description'), {
    target: { value: 'Slow circles' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'More details' }));
  fireEvent.click(screen.getByRole('button', { name: 'More details' }));
  expect(screen.getByLabelText('Description')).toHaveValue('Slow circles');
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mobility' }));
  fireEvent.submit(screen.getByRole('form', { name: 'Quick Add Exercise' }));
  await waitFor(() => expect(added).toHaveBeenCalled());
  expect(posts[0].body).toMatchObject({
    notes: 'Keep hips level',
    description: 'Slow circles',
  });
  expect(posts[1]).toMatchObject({
    path: '/collections/collection-1/exercises',
    body: { exerciseId: 'new-1', position: 0 },
  });
});
it('preserves a failed draft and blocks duplicate in-flight submits', async () => {
  failCreate = true;
  setup();
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Keep me' },
  });
  const form = screen.getByRole('form', { name: 'Quick Add Exercise' });
  fireEvent.submit(form);
  fireEvent.submit(form);
  await screen.findByRole('alert');
  expect(posts).toHaveLength(1);
  expect(screen.getByLabelText('Name')).toHaveValue('Keep me');
});
it('retries failed memberships without creating another exercise', async () => {
  failAttach = true;
  const added = setup();
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Keep me' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mobility' }));
  fireEvent.submit(screen.getByRole('form', { name: 'Quick Add Exercise' }));
  await screen.findByRole('alert');
  failAttach = false;
  fireEvent.submit(screen.getByRole('form', { name: 'Quick Add Exercise' }));
  await waitFor(() => expect(added).toHaveBeenCalled());
  expect(posts.filter((p) => p.path === '/exercises')).toHaveLength(1);
});

it('Enter in the collection picker selects without submitting the exercise', async () => {
  setup();
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Hip CARs' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Collection' }));
  await screen.findByRole('button', { name: 'Mobility' });
  fireEvent.keyDown(
    screen.getByLabelText('Search collections for new exercise'),
    { key: 'Enter' },
  );
  expect(
    screen.getByRole('button', { name: 'Remove Mobility' }),
  ).toBeInTheDocument();
  expect(posts).toEqual([]);
});
