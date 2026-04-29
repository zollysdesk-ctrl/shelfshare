import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSupabaseClient } from '@shelfshare/shared';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createSupabaseClient(url, anonKey, {
  storage: AsyncStorage,
  // Mobile apps should not detect session in URL (no deep-link auth callback yet)
  detectSessionInUrl: false,
});
