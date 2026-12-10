import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://vmzsipfygjvfnpikkjzk.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3M_xPHg-lxG7t-2PHGC_8w_6RzlQqfW';
export const R2_PUBLIC_URL = 'https://cdn.diunotesbuddy.live';
export const WORKER_URL = 'https://diunotes-gatekeeper.ocean-mallik.workers.dev';

const CHUNK_SIZE = 1800;
const CHUNK_MARKER_PREFIX = '__chunked__:';

function sanitizeStoreKey(key: string): string {
  // SecureStore keys allow alphanumeric characters, ".", "-", and "_"
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function safeGetItem(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (err) {
    console.error(`SecureStore.getItemAsync failed for key "${key}":`, err);
    return null;
  }
}

async function safeSetItem(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch (err) {
    console.error(`SecureStore.setItemAsync failed for key "${key}":`, err);
  }
}

async function safeDeleteItem(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch (err) {
    console.error(`SecureStore.deleteItemAsync failed for key "${key}":`, err);
  }
}

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      } catch (err) {
        console.error(`localStorage.getItem failed for key "${key}":`, err);
        return null;
      }
    }

    try {
      const safeKey = sanitizeStoreKey(key);
      const raw = await safeGetItem(safeKey);
      if (!raw) return null;

      if (raw.startsWith(CHUNK_MARKER_PREFIX)) {
        const count = parseInt(raw.slice(CHUNK_MARKER_PREFIX.length), 10);
        if (!Number.isFinite(count) || count <= 0) return null;
        const chunks: string[] = [];
        for (let i = 0; i < count; i++) {
          const part = await safeGetItem(`${safeKey}_chunk_${i}`);
          if (part === null) return null;
          chunks.push(part);
        }
        return chunks.join('');
      }

      return raw;
    } catch (err) {
      console.error(`ExpoSecureStoreAdapter.getItem failed for key "${key}":`, err);
      return null;
    }
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      } catch (err) {
        console.error(`localStorage.setItem failed for key "${key}":`, err);
      }
      return;
    }

    try {
      const safeKey = sanitizeStoreKey(key);
      const existing = await safeGetItem(safeKey);
      if (existing && existing.startsWith(CHUNK_MARKER_PREFIX)) {
        const oldCount = parseInt(existing.slice(CHUNK_MARKER_PREFIX.length), 10);
        if (Number.isFinite(oldCount) && oldCount > 0) {
          for (let i = 0; i < oldCount; i++) {
            await safeDeleteItem(`${safeKey}_chunk_${i}`);
          }
        }
      }

      if (value.length <= CHUNK_SIZE) {
        await safeSetItem(safeKey, value);
        return;
      }

      const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        const chunk = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await safeSetItem(`${safeKey}_chunk_${i}`, chunk);
      }
      await safeSetItem(safeKey, `${CHUNK_MARKER_PREFIX}${totalChunks}`);
    } catch (err) {
      console.error(`ExpoSecureStoreAdapter.setItem failed for key "${key}":`, err);
    }
  },

  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } catch (err) {
        console.error(`localStorage.removeItem failed for key "${key}":`, err);
      }
      return;
    }

    try {
      const safeKey = sanitizeStoreKey(key);
      const existing = await safeGetItem(safeKey);
      if (existing && existing.startsWith(CHUNK_MARKER_PREFIX)) {
        const count = parseInt(existing.slice(CHUNK_MARKER_PREFIX.length), 10);
        if (Number.isFinite(count) && count > 0) {
          for (let i = 0; i < count; i++) {
            await safeDeleteItem(`${safeKey}_chunk_${i}`);
          }
        }
      }
      await safeDeleteItem(safeKey);
    } catch (err) {
      console.error(`ExpoSecureStoreAdapter.removeItem failed for key "${key}":`, err);
    }
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});
