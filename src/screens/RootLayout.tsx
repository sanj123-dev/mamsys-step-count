import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { registerHealthConnectBackgroundSync } from '@/src/background/health-connect-sync';
import { getRegisteredUser } from '@/src/storage/user-storage';
import { useState } from 'react';
import { getAuthenticated, setAuthenticated, subscribeAuth } from '@/src/storage/auth-state';

export const unstable_settings = {
  anchor: '(tabs)',
};

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticatedLocal] = useState(getAuthenticated());

  useEffect(() => {
    return subscribeAuth((value) => {
      setIsAuthenticatedLocal(value);
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const user = await getRegisteredUser();
      if (!mounted) return;
      setAuthenticated(Boolean(user?.userId));
      setIsAuthReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    void registerHealthConnectBackgroundSync();
  }, []);

  useEffect(() => {
    if (isAuthReady) {
      void SplashScreen.hideAsync();
    }
  }, [isAuthReady]);

  if (!isAuthReady) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="news" options={{ title: 'Health News' }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack.Protected>
      </Stack>
      <StatusBar style="dark" backgroundColor="#ffffff" translucent={false} />
    </ThemeProvider>
  );
}
