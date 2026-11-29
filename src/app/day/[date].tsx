// One day, opened from the Week list or the month: its plans, its routine (tick today and earlier this week),
// and for a past day, how it went. Past weeks are read-only history.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState, useStore } from '../../data/StoreContext';
import { toggleEntry } from '../../domain/ticks';
import { MAX_WEEK_OFFSET, buildDay } from '../../domain/week';
import { addDays, toISODate, weekStartOf } from '../../lib/dates';
import { Icon } from '../../ui/Icon';
import { Label } from '../../ui/kit';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';
import { MOVE_HINT, useMoveStandingPlan } from '../../ui/useMoveStandingPlan';
import { useNow } from '../../ui/useNow';
import { PlanLine, RoutineRow, StatusChip } from '../../ui/weekParts';

export default function DaySheet() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const now = useNow();
  const insets = useSafeAreaInsets();
  const { date } = useLocalSearchParams<{ date: string }>();
  const day = useMemo(() => buildDay(s, now, date), [s, now, date]);
  const today = toISODate(now);
  const lastPlanDay = addDays(weekStartOf(today), 7 * (MAX_WEEK_OFFSET + 1) - 1);
  const canPlan = date >= today && date <= lastPlanDay;
  const checkin = day.checkin;
  const moveStanding = useMoveStandingPlan();

  return (
    <ScrollView style={{ backgroundColor: t.card }} contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt kind="display" weight={700} size={26} color={t.ink} accessibilityRole="header">
            {day.name}
          </Txt>
          <Txt size={14} color={t.muted}>
            {[day.dateLabel, day.isToday ? 'Today' : null, day.label].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        {day.status ? <StatusChip status={day.status} /> : null}
        {checkin.state !== 'none' ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={4}
            onPress={() => router.push({ pathname: '/checkin/[date]', params: { date } })}
            style={[styles.pill, { backgroundColor: checkin.state === 'pending' ? t.nowChip : t.fieldBg }]}
          >
            <Txt size={13} weight={700} color={checkin.state === 'pending' ? t.nowChipInk : t.muted}>
              {checkin.state === 'pending' ? 'Check in' : 'Change check-in'}
            </Txt>
          </Pressable>
        ) : null}
      </View>

      {day.note || day.backupTags.length ? (
        <Txt size={13.5} color={t.muted}>
          {[day.note, ...day.backupTags].filter(Boolean).join(' · ')}
        </Txt>
      ) : null}

      <View style={styles.sectionHead}>
        <Label>Plans</Label>
        {canPlan ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add a plan on ${day.name}`}
            hitSlop={4}
            onPress={() => router.push({ pathname: '/plan', params: { date } })}
            style={[styles.add, { backgroundColor: t.fieldBg }]}
          >
            <Icon name="plus" size={16} color={t.ink} strokeWidth={2.4} />
            <Txt size={13} weight={600} color={t.ink}>
              Add a plan
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {day.cards.length === 0 ? (
        <Txt size={15} weight={700} color={t.freeInk}>
          Free · nothing planned
        </Txt>
      ) : (
        <View>
          {day.cards.map((c, i) => (
            <PlanLine
              key={c.key}
              card={c}
              first={i === 0}
              onPress={
                c.planId
                  ? () => router.push({ pathname: '/plan', params: { id: c.planId! } })
                  : c.eventKey
                    ? () => router.push({ pathname: '/event/[key]', params: { key: c.eventKey! } })
                    : moveStanding(c)
              }
              {...(moveStanding(c) ? { hint: MOVE_HINT } : {})}
            />
          ))}
        </View>
      )}

      <View style={styles.sectionHead}>
        <Label>Routine</Label>
      </View>
      {day.rows.length === 0 ? (
        <Txt size={14} color={t.muted}>
          Nothing to tick this day.
        </Txt>
      ) : (
        <View>
          {day.rows.map((r, i) => (
            <RoutineRow key={r.key} row={r} first={i === 0} onPress={() => store.update((st) => toggleEntry(st, date, r.key, new Date()))} />
          ))}
        </View>
      )}
      {day.past && day.routine ? (
        <Txt size={13} color={t.muted}>
          {day.routine}
        </Txt>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 18, paddingTop: 22, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { minHeight: 36, paddingHorizontal: 12, borderRadius: 99, justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, minHeight: 36 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 99 },
});
