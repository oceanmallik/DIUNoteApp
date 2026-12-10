import { Session, User } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../services/supabase';

WebBrowser.maybeCompleteAuthSession();

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: 'user' | 'admin' | string;
  points: number;
}

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  initialized: boolean;
  authLoading: boolean;
  canUpload: boolean;
  isNonDiuUser: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  profile: null,
  initialized: false,
  authLoading: false,
  canUpload: false,
  isNonDiuUser: false,
  signInWithGoogle: async () => false,
  signOut: async () => {},
  refreshProfile: async () => null,
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

function extractAuthParams(rawUrl: string): Record<string, string> {
  const params: Record<string, string> = {};

  try {
    const parsed = Linking.parse(rawUrl);
    if (parsed.queryParams) {
      for (const [key, value] of Object.entries(parsed.queryParams)) {
        if (typeof value === 'string') {
          params[key] = value;
        } else if (Array.isArray(value) && typeof value[0] === 'string') {
          params[key] = value[0];
        }
      }
    }
  } catch (err) {
    console.error('Linking.parse failed on auth callback URL:', err);
  }

  // Regex fallback across both query (?) and hash (#) segments for custom schemes
  const paramMatches = rawUrl.matchAll(/[?&#]([^=&#]+)=([^&#]*)/g);
  for (const match of paramMatches) {
    try {
      const key = decodeURIComponent(match[1]);
      const value = decodeURIComponent(match[2].replace(/\+/g, ' '));
      if (!params[key]) {
        params[key] = value;
      }
    } catch {
      params[match[1]] = match[2];
    }
  }

  return params;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initialized, setInitialized] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const processedUrlsRef = useRef<Set<string>>(new Set());

  const loadProfile = useCallback(async (userId: string | undefined | null): Promise<UserProfile | null> => {
    if (!userId) {
      setProfile(null);
      return null;
    }

    const queryProfile = async () =>
      supabase
        .from('profiles')
        .select('id, email, full_name, avatar_url, role, points')
        .eq('id', userId)
        .maybeSingle();

    let { data, error } = await queryProfile();
    if (!data && !error) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const retry = await queryProfile();
      data = retry.data;
      error = retry.error;
    }

    if (!error && data) {
      const typed = data as UserProfile;
      setProfile(typed);
      return typed;
    }

    return null;
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const uid = session?.user?.id ?? user?.id;
    return loadProfile(uid);
  }, [loadProfile, session?.user?.id, user?.id]);

  const handleAuthCallbackUrl = useCallback(
    async (url: string): Promise<boolean> => {
      if (!url || processedUrlsRef.current.has(url)) {
        return false;
      }

      const params = extractAuthParams(url);
      const hasAuthPayload = Boolean(
        params.code ||
          (params.access_token && params.refresh_token) ||
          params.error ||
          params.error_description
      );

      if (!hasAuthPayload) {
        return false;
      }

      // Mark before awaiting so simultaneous Linking + WebBrowser callbacks do not double-exchange a PKCE code
      processedUrlsRef.current.add(url);

      if (params.error_description || params.error) {
        const msg = params.error_description || params.error;
        console.error('OAuth callback error:', msg, url);
        Alert.alert('Login Error', msg);
        return false;
      }

      if (params.code) {
        const { data: exchanged, error } = await supabase.auth.exchangeCodeForSession(params.code);
        if (error) {
          console.error('supabase.auth.exchangeCodeForSession failed:', error);
          Alert.alert('Login Error', error.message);
          return false;
        }
        if (exchanged.session?.user?.id) {
          setSession(exchanged.session);
          setUser(exchanged.session.user);
          await loadProfile(exchanged.session.user.id);
        }
        return true;
      }

      if (params.access_token && params.refresh_token) {
        const { data: sessionData, error } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
        if (error) {
          console.error('supabase.auth.setSession failed:', error);
          Alert.alert('Login Error', error.message);
          return false;
        }
        if (sessionData.session?.user?.id) {
          setSession(sessionData.session);
          setUser(sessionData.session.user);
          await loadProfile(sessionData.session.user.id);
        }
        return true;
      }

      return false;
    },
    [loadProfile]
  );

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentSession = data.session ?? null;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        if (currentSession?.user?.id) {
          await loadProfile(currentSession.user.id);
        }

        const initialUrl = await Linking.getInitialURL();
        if (mounted && initialUrl) {
          await handleAuthCallbackUrl(initialUrl);
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        if (mounted) setInitialized(true);
      }
    };

    init();

    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      handleAuthCallbackUrl(url);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user?.id) {
        await loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      linkingSubscription.remove();
      authListener.subscription.unsubscribe();
    };
  }, [loadProfile, handleAuthCallbackUrl]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    try {
      const redirectTo = AuthSession.makeRedirectUri({
        scheme: 'com.oceanmallik.diunote',
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error('Could not initialize Google sign-in URL.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === 'success' && result.url) {
        return await handleAuthCallbackUrl(result.url);
      }

      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [handleAuthCallbackUrl]);

  const signOut = useCallback(async (): Promise<void> => {
    setAuthLoading(true);
    try {
      await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const effectiveEmail = (
    profile?.email ||
    user?.email ||
    (typeof user?.user_metadata?.email === 'string' ? user.user_metadata.email : '') ||
    ''
  )
    .trim()
    .toLowerCase();
  const canUpload = Boolean(user && (effectiveEmail.endsWith('@diu.edu.bd') || profile?.role === 'admin'));
  const isNonDiuUser = Boolean(user && !canUpload);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      initialized,
      authLoading,
      canUpload,
      isNonDiuUser,
      signInWithGoogle,
      signOut,
      refreshProfile,
    }),
    [user, session, profile, initialized, authLoading, canUpload, isNonDiuUser, signInWithGoogle, signOut, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
