import { z } from 'zod';

export interface OnboardingStatus {
  onboardingCompleted: boolean;
  starterLibrarySeeded: boolean;
  /** Settings-page toggle: whether onboarding keeps reappearing on sign-in
   * regardless of completion. */
  onboardingVisible: boolean;
}

export const updateOnboardingVisibilitySchema = z.object({
  visible: z.boolean(),
});
export type UpdateOnboardingVisibilityDto = z.infer<
  typeof updateOnboardingVisibilitySchema
>;
