import { Stack, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../logic/AuthProvider';
import { useAppTheme } from '../logic/ThemeProvider';

export default function Login() {
  const { session, initialized, authLoading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (initialized && session) {
      router.replace('/(tabs)' as any);
    }
  }, [initialized, session, router]);

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err: any) {
      Alert.alert('Login Failed', err?.message || 'Could not sign in with Google.');
    }
  };

  if (!initialized) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.contentWrapper}>
        <View style={styles.headerContainer}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            DIU <Text style={{ color: colors.activeIcon }}>Notes</Text>
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Your campus, your notes.</Text>
        </View>

        <View
          style={[
            styles.cardContainer,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Sign in with Google</Text>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.accent,
                opacity: authLoading || pressed ? 0.85 : 1,
              },
            ]}
            onPress={handleGoogleLogin}
            disabled={authLoading}
          >
            <View style={[styles.iconWrap, { backgroundColor: '#ffffff' }]}>
              {authLoading ? (
                <ActivityIndicator size="small" color={colors.accentText} />
              ) : (
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <Path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <Path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                    fill="#FBBC05"
                  />
                  <Path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </Svg>
              )}
            </View>
            <View style={styles.btnTextBlock}>
              <Text style={[styles.btnLabel, { color: colors.accentText }]}>
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </Text>
              <Text style={[styles.btnHint, { color: colors.accentText, opacity: 0.75 }]}>
                Uploading requires @diu.edu.bd
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.replace('/(tabs)' as any)}
            style={({ pressed }) => [
              styles.skipButton,
              {
                backgroundColor: pressed ? colors.cardPressed : colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.skipText, { color: colors.textPrimary }]}>Continue browsing</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  headerContainer: {
    marginBottom: 28,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  cardContainer: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 6,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTextBlock: {
    flex: 1,
  },
  btnLabel: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 1,
  },
  btnHint: {
    fontSize: 11,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  skipButton: {
    paddingVertical: 11,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  skipText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
});
