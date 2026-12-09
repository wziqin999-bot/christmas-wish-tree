/**
 * Where the wishes are stored.
 *
 * Leave both empty and the page runs in "local preview" mode: wishes stay in this browser only.
 * To let everyone share one tree, create a free Supabase project, run supabase/schema.sql in its
 * SQL editor, then paste the two values from Project Settings → API here:
 *
 *   SUPABASE_URL  the Project URL, like https://abcdxyz.supabase.co
 *   SUPABASE_KEY  the Publishable key (sb_publishable_…) or the legacy "anon" key
 *
 * Both are meant to be public. Never put the secret / service_role key in this file.
 */
export const SUPABASE_URL = '';
export const SUPABASE_KEY = '';

/** The style shown on first visit: 'classic', 'ember' or 'magic'. */
export const DEFAULT_THEME = 'classic';
