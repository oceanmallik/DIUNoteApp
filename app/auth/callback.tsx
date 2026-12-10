import { Stack, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (session) {
      router.replace('/(tabs)' as any);
      return;
    }

    const timeout = setTimeout(() => {
      router.replace('/(tabs)' as any);
    }, 4000);

    return () => clearTimeout(timeout);
  }, [session, router]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator size="large" color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
