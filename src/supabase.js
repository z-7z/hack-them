import { createClient } from '@supabase/supabase-js';

// Supabase client for the Verify app.
// Reads ONLY the public host environment variables:
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (anon/publishable key)
// Never put the service_role key in frontend code or in a committed .env.
// When the variables are absent the client stays null and src/data.js
// falls back to localStorage (local development / node tests only).
const env = import.meta.env ?? {};
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
export const isSupabaseConfigured = Boolean(supabase);
