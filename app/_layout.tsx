import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import MobileAds from 'react-native-google-mobile-ads';
import 'react-native-reanimated';

import { ArchiveTaxonomyProvider } from '../logic/ArchiveTaxonomyProvider';
import { AuthProvider } from '../logic/AuthProvider';
import { AppThemeProvider, useAppTheme } from '../logic/ThemeProvider';

export const unstable_settings = {
  initialRouteName: 'index',
};

SplashScreen.preventAutoHideAsync().catch(() => { });

function RootLayoutNav() {
  const { activeTheme, colors } = useAppTheme();

  const baseTheme = activeTheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.activeIcon,
      background: colors.background,
      card: colors.surfaceElevated,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.destructive,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <AuthProvider>
        <ArchiveTaxonomyProvider>
          <Stack>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(pages)" options={{ headerShown: false }} />
            <Stack.Screen name="(secret)" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <StatusBar style={activeTheme === 'dark' ? 'light' : 'dark'} />
        </ArchiveTaxonomyProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    'Aubrey-Regular': require('../assets/fonts/Aubrey-Regular.ttf'),
    'BitcountSingle-Regular': require('../assets/fonts/BitcountSingle-Regular.ttf'),
    'Cause-Bold': require('../assets/fonts/Cause-Bold.ttf'),
    'Cause-Regular': require('../assets/fonts/Cause-Regular.ttf'),
    'PlaywriteGBJ-Italic': require('../assets/fonts/PlaywriteGBJ-Italic.ttf'),
    'PlaywriteGBJ-Regular': require('../assets/fonts/PlaywriteGBJ-Regular.ttf'),
    'PlaywriteGBJ-Thin': require('../assets/fonts/PlaywriteGBJ-Thin.ttf'),
    'SpaceGrotesk-Bold': require('../assets/fonts/SpaceGrotesk-Bold.ttf'),
    'SpaceGrotesk-Regular': require('../assets/fonts/SpaceGrotesk-Regular.ttf'),
  });

  useEffect(() => {
    MobileAds().initialize();
  }, []);



  if (error) {
    throw error;
  }

  if (!loaded) {
    return <View style={{ flex: 1, backgroundColor: '#121212' }} />;
  }

  return (
    <GestureHandlerRootView
      style={{ flex: 1 }}
      onLayout={() => { SplashScreen.hideAsync().catch(() => { }); }}
    >
      <AppThemeProvider>
        <RootLayoutNav />
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}