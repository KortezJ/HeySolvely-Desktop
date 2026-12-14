import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const supabaseUrl =
  import.meta.env.EXPO_PUBLIC_SUPABASE_URL ||
  import.meta.env.VITE_SUPABASE_URL ||
  '';
export const supabasePublishableKey =
  import.meta.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

function createStubClient(): SupabaseClient {
  const emptySession = { data: { session: null }, error: null };
  const emptyUser = { data: { user: null }, error: null };
  const chain: any = {
    select: () => chain,
    insert: async () => ({ data: null, error: null }),
    update: () => chain,
    eq: () => chain,
    single: async () => ({ data: null, error: null }),
    then: undefined,
  };
  chain.select = () => ({
    eq: () => ({
      single: async () => ({ data: null, error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
    }),
  });

  return {
    auth: {
      getSession: async () => emptySession,
      getUser: async () => emptyUser,
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
      setSession: async () => ({ data: { session: null, user: null }, error: new Error('Auth not configured') }),
      signOut: async () => ({ error: null }),
      signInWithPassword: async () => ({ data: { session: null, user: null }, error: new Error('Auth not configured') }),
    },
    from: () => chain,
    rpc: async () => ({ data: null, error: null }),
  } as unknown as SupabaseClient;
}

export const supabase: SupabaseClient =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          // The desktop shell owns persistence and token refresh. The overlay
          // receives the current session over IPC so both windows cannot race
          // to rotate the same refresh token.
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : createStubClient();
