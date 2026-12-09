import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://vmzsipfygjvfnpikkjzk.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3M_xPHg-lxG7t-2PHGC_8w_6RzlQqfW';
export const R2_PUBLIC_URL = 'https://cdn.diunotesbuddy.live';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
