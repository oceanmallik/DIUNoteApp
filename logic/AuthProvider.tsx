import {
  GoogleSignin,
  isCancelledResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../services/supabase';

GoogleSignin.configure({
  webClientId: '386416086744-f47je2vdk4kba4150jkdmdnv1lli92l8.apps.googleusercontent.com',
  offlineAccess: false,
});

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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initialized, setInitialized] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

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
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        if (mounted) setInitialized(true);
      }
    };

    init();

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
      authListener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();

      if (isCancelledResponse(response)) {
        return false;
      }

      const idToken =
        response.data?.idToken ??
        (response as unknown as { idToken?: string | null }).idToken ??
        null;

      if (!idToken) {
        throw new Error('No Google ID token was received.');
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        Alert.alert('Sign in failed', error.message);
        return false;
      }

      const nextSession = data.session ?? null;
      const nextUser = nextSession?.user ?? data.user ?? null;

      if (nextSession) {
        setSession(nextSession);
      }
      if (nextUser) {
        setUser(nextUser);
        await loadProfile(nextUser.id);
        return true;
      }

      return false;
    } catch (error: unknown) {
      const code = (error as { code?: string } | null)?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        return false;
      }
      throw error;
    } finally {
      setAuthLoading(false);
    }
  }, [loadProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    setAuthLoading(true);
    try {
      try {
        await GoogleSignin.signOut();
      } catch (err) {
        console.warn('GoogleSignin.signOut failed:', err);
      }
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
