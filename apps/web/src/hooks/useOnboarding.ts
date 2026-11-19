import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';

export interface OnboardingStatus {
  onboardingCompleted: boolean;
  starterLibrarySeeded: boolean;
  /** Settings-page toggle: whether onboarding keeps reappearing on sign-in
   * regardless of completion. */
  onboardingVisible: boolean;
}

export interface StarterGuideLink {
  label: string;
  title: string;
  provider: string;
  url: string;
  description: string;
}

export interface StarterGuide {
  title: string;
  subtitle: string;
  sourceAttribution: string;
  featuredGuide: StarterGuideLink;
  secondaryGuide: StarterGuideLink;
  steps: string[];
  footnote: string;
}

export function useStarterGuide() {
  const session = useAuthStore((s) => s.session);
  return useQuery<StarterGuide>({
    queryKey: ['onboarding', 'starter-guide'],
    queryFn: () => apiClient.get<StarterGuide>('/onboarding/starter-guide'),
    enabled: !!session,
    staleTime: Infinity,
  });
}

export function useOnboardingStatus() {
  const session = useAuthStore((s) => s.session);
  return useQuery<OnboardingStatus>({
    queryKey: ['onboarding', 'status', session?.user.id],
    queryFn: () => apiClient.get<OnboardingStatus>('/onboarding/status'),
    enabled: !!session,
  });
}

function useInvalidateOnboarding() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['onboarding'] }),
      queryClient.invalidateQueries({ queryKey: ['exercises'] }),
      queryClient.invalidateQueries({ queryKey: ['collections'] }),
    ]);
}

export function useSkipOnboarding() {
  const invalidate = useInvalidateOnboarding();
  return useMutation({
    mutationFn: () => apiClient.post<OnboardingStatus>('/onboarding/skip'),
    onSuccess: invalidate,
  });
}

export function useImportStarterLibrary() {
  const invalidate = useInvalidateOnboarding();
  return useMutation({
    mutationFn: () =>
      apiClient.post<OnboardingStatus>('/onboarding/starter-library'),
    onSuccess: invalidate,
  });
}

/** The Settings-page toggle: turning this back on makes onboarding
 * reappear on the next sign-in even though it was already completed. */
export function useSetOnboardingVisibility() {
  const invalidate = useInvalidateOnboarding();
  return useMutation({
    mutationFn: (visible: boolean) =>
      apiClient.patch<OnboardingStatus>('/onboarding/visibility', {
        visible,
      }),
    onSuccess: invalidate,
  });
}
