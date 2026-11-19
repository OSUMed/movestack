import { apiClient } from './apiClient';

vi.mock('./supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

afterEach(() => vi.unstubAllGlobals());

it('accepts empty successful workout reorder responses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 200 })),
  );
  await expect(
    apiClient.patch('/workouts/test/exercises/step', { position: 1 }),
  ).resolves.toBeUndefined();
});

it('parses JSON responses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ id: 'exercise' })),
  );
  await expect(apiClient.get('/exercises/exercise')).resolves.toEqual({
    id: 'exercise',
  });
});

it('rejects empty failed responses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  );
  await expect(apiClient.get('/exercises')).rejects.toMatchObject({
    status: 401,
  });
});
