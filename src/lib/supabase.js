import { createClient } from '@supabase/supabase-js';

export const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
export const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);
export const DESKTOP_AUTH_STORAGE_KEY = 'heysolvely-desktop-auth-token';

// The desktop shell owns the primary renderer session. The overlay receives the
// current session over the Electron IPC bridge because its file:// renderer has
// a different storage partition from the dashboard window.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        storageKey: DESKTOP_AUTH_STORAGE_KEY,
      },
    })
  : null;
