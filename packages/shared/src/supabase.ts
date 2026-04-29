// =====================================================
// Supabase client factory.
// Web and mobile each import this and pass their own URL/key
// (env names differ: NEXT_PUBLIC_* on web, EXPO_PUBLIC_* on mobile).
// =====================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function createSupabaseClient(
  url: string,
  anonKey: string,
  options?: {
    storage?: any; // AsyncStorage on RN, default localStorage on web
    autoRefreshToken?: boolean;
    persistSession?: boolean;
    detectSessionInUrl?: boolean;
  }
): SupabaseClient {
  if (!url || !anonKey) {
    throw new Error(
      'Missing Supabase URL or anon key. Check your environment variables.'
    );
  }
  return createClient(url, anonKey, {
    auth: {
      storage: options?.storage,
      autoRefreshToken: options?.autoRefreshToken ?? true,
      persistSession: options?.persistSession ?? true,
      detectSessionInUrl: options?.detectSessionInUrl ?? true,
    },
  });
}
