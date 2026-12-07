import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  FoundationResolutions,
  FoundationsInstallReport,
  FoundationsStatus,
} from '@/lib/foundations';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';

const statusKey = (owner: string | undefined) =>
  ['foundations', 'status', owner] as const;

export function useFoundationsStatus() {
  const owner = useAuthStore((s) => s.session?.user.id);
  return useQuery<FoundationsStatus>({
    queryKey: statusKey(owner),
    queryFn: () => apiClient.get<FoundationsStatus>('/foundations/status'),
    enabled: !!owner,
  });
}

/** Dry run (`dryRun: true`) to preview, then the real install. */
export function useInstallFoundations() {
  const owner = useAuthStore((s) => s.session?.user.id);
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      dryRun: boolean;
      resolutions?: FoundationResolutions;
    }) =>
      apiClient.post<FoundationsInstallReport>('/foundations/install', {
        dryRun: input.dryRun,
        resolutions: input.resolutions ?? {},
      }),
    onSuccess: async (report) => {
      if (report.dryRun) return;
      await Promise.all(
        [
          statusKey(owner),
          ['exercises'],
          ['collections'],
          ['workouts'],
          ['practice'],
          ['analytics'],
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
}
