/**
 * The verified identity attached to every authenticated request via
 * `@CurrentUser()`. `id` is the Supabase Auth user id (`sub` claim, the same
 * id as `profiles.id` and every `owner_id` column) - the only thing
 * services use to scope queries. Never trust a client-supplied owner id.
 */
export interface SupabaseUser {
  id: string;
  email?: string;
  /** From `app_metadata` (server-controlled). Never from `user_metadata`,
   * which the user can edit themselves. Unused today; here for later. */
  role?: string;
}
