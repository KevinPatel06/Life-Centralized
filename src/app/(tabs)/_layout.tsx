import { Tabs, router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '../../ui/Icon';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';

const TABS: ({ name: string; label: string; icon: IconName } | 'add')[] = [
  { name: 'index', label: 'Today', icon: 'sun' },
  { name: 'priorities', label: 'Priorities', icon: 'flag' },
  'add',
  { name: 'week', label: 'Week', icon: 'cal' },
  { name: 'settings', label: 'Settings', icon: 'sliders' },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="priorities" options={{ title: 'Priorities' }} />
      <Tabs.Screen name="week" options={{ title: 'Week' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}

/** The Bento tab bar: flat on the ground, with the dark + in the middle that opens Quick add. */
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: t.tabBg, borderTopColor: t.bgLine }]}>
      {TABS.map((tab) => {
        if (tab === 'add') {
          return (
            <View key="add" style={styles.slot}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quick add"
                onPress={() => router.push('/quick-add')}
                style={({ pressed }) => [styles.fab, { backgroundColor: t.fabBg, opacity: pressed ? 0.85 : 1 }]}
              >
                <Icon name="plus" size={24} strokeWidth={2.5} color={t.fabInk} />
              </Pressable>
            </View>
          );
        }
        const on = current === tab.name;
        const color = on ? t.tabOn : t.tabInk;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
            onPress={() => {
              const route = state.routes.find((r) => r.name === tab.name);
              if (!on && route) navigateToTab(route.key);
            }}
            style={styles.tab}
          >
            <Icon name={tab.icon} size={22} color={color} strokeWidth={on ? 2.2 : 2} />
            <Txt size={11} weight={on ? 700 : 500} color={color}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 6, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  slot: { width: 72, alignItems: 'center' },
  fab: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
