import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bootState, refreshDay } from '../data/boot';
import { syncFromPhone } from '../data/calendarSync';
import { openAppDb } from '../data/openDb';
import { type Store, createStore } from '../data/store';
import { StoreProvider } from '../data/StoreContext';
import { toISODate } from '../lib/dates';
import { FONT_ASSETS } from '../ui/fonts';
import { useTheme } from '../ui/ThemeContext';

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONT_ASSETS);
  const [store, setStore] = useState<Store | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await createStore(await openAppDb());
        bootState(s, new Date());
        if (alive) setStore(s);
        syncFromPhone(s, new Date()).catch((e) => console.warn('Calendar sync failed', e));
      } catch (e) {
        if (alive) setFailure(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!store) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshDay(store, new Date());
      syncFromPhone(store, new Date()).catch((e) => console.warn('Calendar sync failed', e));
    });
    // Roll the day over at midnight even if the app stays open.
    let day = toISODate(new Date());
    const tick = setInterval(() => {
      const today = toISODate(new Date());
      if (today !== day) {
        day = today;
        refreshDay(store, new Date());
      }
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [store]);

  if (failure) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#E9EBEE' }}>
        <Text style={{ fontSize: 17, color: '#16181C' }}>Life Centralized couldn&apos;t open its data.</Text>
        <Text style={{ marginTop: 8, color: '#5B616B' }}>{failure}</Text>
      </View>
    );
  }
  if (!fontsLoaded || !store) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider store={store}>
        <AppStack />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const t = useTheme();
  const sheet = {
    presentation: 'formSheet' as const,
    sheetGrabberVisible: true,
    sheetCornerRadius: 26,
    contentStyle: { backgroundColor: t.card },
  };
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="notes" />
        <Stack.Screen name="day/[date]" options={{ ...sheet, sheetAllowedDetents: [0.75, 1] }} />
        <Stack.Screen name="quick-add" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
        <Stack.Screen name="plan" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="checkin/[date]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="task/[id]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="event/[key]" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="routine" />
        <Stack.Screen name="routine-item" options={{ ...sheet, sheetAllowedDetents: [1] }} />
      </Stack>
    </>
  );
}
