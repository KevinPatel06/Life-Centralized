import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { shareBackup, pickBackup } from '../../data/backupFiles';
import { useAppState, useStore } from '../../data/StoreContext';
import { calendarGroups } from '../../domain/calendar';
import { startOfDay } from '../../domain/lifecycle';
import { restoreFlow, setCharcoalInDark, setGoalTarget } from '../../domain/settings';
import type { GoalId } from '../../domain/types';
import { toISODate } from '../../lib/dates';
import { Icon } from '../../ui/Icon';
import { Card, Screen, Switch, shadow } from '../../ui/kit';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';

const GOALS: { id: GoalId; name: string }[] = [
  { id: 'gym', name: 'Gym' },
  { id: 'trading', name: 'Trading' },
  { id: 'cardio', name: 'Cardio' },
];

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Settings() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const [goalsOpen, setGoalsOpen] = useState(false);

  async function backUp() {
    try {
      await shareBackup(store.getState());
    } catch (e) {
      Alert.alert('Backup failed', message(e));
    }
  }

  async function restore() {
    let step;
    try {
      step = restoreFlow(await pickBackup());
    } catch (e) {
      Alert.alert('Not restored', message(e));
      return;
    }
    if (step.kind === 'cancelled') return;
    if (step.kind === 'error') {
      Alert.alert('Not restored', step.message);
      return;
    }
    const { state, summary } = step;
    Alert.alert('Restore this backup?', `Replace everything on this phone with this backup? It has ${summary}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replace',
        style: 'destructive',
        onPress: async () => {
          try {
            await store.replace(startOfDay(state, toISODate(new Date())));
            Alert.alert('Restored', `Loaded ${summary}.`);
          } catch (e) {
            Alert.alert('Restore failed', message(e));
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
        Settings
      </Txt>

      <Section>Look</Section>
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Txt size={15} color={t.ink}>
              Dark look in Dark Mode
            </Txt>
            <Txt size={12.5} color={t.muted}>
              Switches when your iPhone does
            </Txt>
          </View>
          <Switch
            value={s.settings.charcoalInDark}
            label="Use the dark look when iPhone is in Dark Mode"
            onChange={(on) => store.update((st) => setCharcoalInDark(st, on))}
          />
        </View>
      </Card>

      <Section>More</Section>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        <LinkRow
          first
          label="Weekly goals"
          detail={GOALS.map((g) => `${g.name} ${s.goalTargets[g.id]}`).join(' · ')}
          onPress={() => setGoalsOpen((o) => !o)}
          expanded={goalsOpen}
        />
        {goalsOpen ? (
          <View style={{ paddingBottom: 8 }}>
            {GOALS.map((g) => (
              <View key={g.id} style={styles.stepRow}>
                <Txt size={15} color={t.ink} style={{ flex: 1 }}>
                  {g.name}
                </Txt>
                <StepButton label={`Fewer ${g.name}`} icon="minus" onPress={() => store.update((st) => setGoalTarget(st, g.id, st.goalTargets[g.id] - 1))} />
                <Txt kind="display" weight={600} size={22} color={t.ink} style={styles.stepValue}>
                  {s.goalTargets[g.id]}
                </Txt>
                <StepButton label={`More ${g.name}`} icon="plus" onPress={() => store.update((st) => setGoalTarget(st, g.id, st.goalTargets[g.id] + 1))} />
              </View>
            ))}
            <Txt size={12.5} color={t.muted}>
              Times per week, Monday to Sunday.
            </Txt>
          </View>
        ) : null}
        <LinkRow label="Routine blocks" detail="Mon – Sun" onPress={() => router.push('/routine')} />
        <LinkRow
          label="iPhone calendar"
          detail={s.calendar.imported ? `${calendarGroups(s).kept} events kept` : 'Not imported yet'}
          onPress={() => router.push('/calendar')}
        />
        <LinkRow label="Back up my data" detail="Save to Files" onPress={backUp} />
        <LinkRow label="Restore from a backup" detail="Replaces this phone's data" onPress={restore} />
      </View>
    </Screen>
  );
}

function Section({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Txt size={12} weight={600} color={t.onBgMuted} style={styles.section}>
      {String(children).toUpperCase()}
    </Txt>
  );
}

function LinkRow({
  label,
  detail,
  onPress,
  first = false,
  expanded,
}: {
  label: string;
  detail?: string;
  onPress: () => void;
  first?: boolean;
  expanded?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.link, { borderTopWidth: first ? 0 : 1, borderTopColor: t.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <Txt size={15} color={t.ink} style={{ flex: 1 }}>
        {label}
      </Txt>
      {detail ? (
        <Txt size={13} color={t.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
          {detail}
        </Txt>
      ) : null}
      <Icon name="right" size={18} color={t.muted} />
    </Pressable>
  );
}

function StepButton({ label, icon, onPress }: { label: string; icon: 'minus' | 'plus'; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.step, { backgroundColor: t.fieldBg }]}>
      {icon === 'plus' ? (
        <Icon name="plus" size={18} color={t.ink} strokeWidth={2.4} />
      ) : (
        <View style={{ width: 14, height: 2.4, borderRadius: 2, backgroundColor: t.ink }} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 6, marginBottom: -6, marginLeft: 4, letterSpacing: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  links: { borderRadius: 22, paddingHorizontal: 14 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  stepValue: { minWidth: 32, textAlign: 'center' },
  step: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
