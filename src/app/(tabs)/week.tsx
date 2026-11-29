// Week tab: a list of days (this week, past weeks for history, or weeks ahead), or a month of hangouts and birthdays.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAppState } from '../../data/StoreContext';
import { MAX_WEEK_OFFSET, buildMonth, buildWeek, dayCards } from '../../domain/week';
import { toISODate } from '../../lib/dates';
import { shortDate, weekdayShort } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { RoundButton, Screen, Segmented, Tile } from '../../ui/kit';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';
import { MOVE_HINT, useMoveStandingPlan } from '../../ui/useMoveStandingPlan';
import { useNow } from '../../ui/useNow';
import { DayRow, GoalsTile, MonthGrid, MonthLegend, PlanLine } from '../../ui/weekParts';

type Mode = 'week' | 'month';

export default function WeekScreen() {
  const [mode, setMode] = useState<Mode>('week');
  return mode === 'week' ? <WeekList mode={mode} setMode={setMode} /> : <MonthPlans mode={mode} setMode={setMode} />;
}

function Header({ title, sub, onBack, onNext, backOff, nextOff, onToday }: {
  title: string;
  sub: string;
  onBack: () => void;
  onNext: () => void;
  backOff: boolean;
  nextOff: boolean;
  onToday?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
          {title}
        </Txt>
        <Txt size={14} color={t.onBgMuted}>
          {sub}
        </Txt>
      </View>
      {onToday ? (
        <Pressable accessibilityRole="button" onPress={onToday} style={[styles.todayBtn, { backgroundColor: t.fabBg }]}>
          <Txt size={13} weight={700} color={t.fabInk}>
            Today
          </Txt>
        </Pressable>
      ) : null}
      <RoundButton icon="left" label="Back" onPress={onBack} disabled={backOff} />
      <RoundButton icon="right" label="Ahead" onPress={onNext} disabled={nextOff} />
    </View>
  );
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

function WeekList({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const s = useAppState();
  const now = useNow();
  const [offset, setOffset] = useState(0);
  const v = useMemo(() => buildWeek(s, now, offset), [s, now, offset]);

  return (
    <Screen>
      <Header
        title={v.title}
        sub={v.range}
        onBack={() => setOffset(v.offset - 1)}
        onNext={() => setOffset(v.offset + 1)}
        backOff={v.offset <= v.minOffset}
        nextOff={v.offset >= MAX_WEEK_OFFSET}
        {...(v.offset !== 0 ? { onToday: () => setOffset(0) } : {})}
      />
      <Segmented options={MODES} value={mode} onChange={setMode} />
      <GoalsTile goals={v.goals} summary={v.summary} />
      <Tile style={{ paddingVertical: 4 }}>
        {v.days.map((d, i) => (
          <DayRow
            key={d.date}
            day={d}
            first={i === 0}
            onPress={() => router.push({ pathname: '/day/[date]', params: { date: d.date } })}
            onCheckin={() => router.push({ pathname: '/checkin/[date]', params: { date: d.date } })}
          />
        ))}
      </Tile>
    </Screen>
  );
}

function MonthPlans({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const t = useTheme();
  const s = useAppState();
  const now = useNow();
  const today = toISODate(now);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(today);
  const m = useMemo(() => buildMonth(s, now, offset), [s, now, offset]);
  const cards = useMemo(() => dayCards(s, selected, today), [s, selected, today]);
  const canPlan = selected >= today;
  const moveStanding = useMoveStandingPlan();

  const goMonth = (next: number) => {
    setOffset(next);
    const v = buildMonth(s, now, next);
    const inMonth = v.weeks.flat().filter((d) => d.inMonth);
    setSelected(inMonth.some((d) => d.date === today) ? today : inMonth[0].date);
  };

  return (
    <Screen>
      <Header
        title={m.title}
        sub={`${m.year} · hangouts and birthdays`}
        onBack={() => goMonth(m.offset - 1)}
        onNext={() => goMonth(m.offset + 1)}
        backOff={m.offset <= m.minOffset}
        nextOff={m.offset >= m.maxOffset}
        {...(m.offset !== 0 ? { onToday: () => goMonth(0) } : {})}
      />
      <Segmented options={MODES} value={mode} onChange={setMode} />
      <MonthGrid month={m} selected={selected} onSelect={(d) => setSelected(d.date)} />
      <MonthLegend />

      <Tile style={{ paddingTop: 12, paddingBottom: 4 }}>
        <View style={styles.selHead}>
          <Txt size={16} weight={700} color={t.ink} style={{ flex: 1 }}>
            {weekdayShort(selected)}, {shortDate(selected)}
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open this day"
            onPress={() => router.push({ pathname: '/day/[date]', params: { date: selected } })}
            style={styles.smallBtn}
          >
            <Txt size={13} weight={600} color={t.muted}>
              Open day
            </Txt>
          </Pressable>
          {canPlan ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add a plan on this day"
              hitSlop={6}
              onPress={() => router.push({ pathname: '/plan', params: { date: selected } })}
              style={[styles.addBtn, { backgroundColor: t.fieldBg }]}
            >
              <Icon name="plus" size={18} color={t.ink} strokeWidth={2.4} />
            </Pressable>
          ) : null}
        </View>
        {cards.length === 0 ? (
          <Txt size={14} weight={700} color={t.freeInk} style={{ paddingVertical: 12 }}>
            Free · nothing planned
          </Txt>
        ) : (
          cards.map((c, i) => (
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
          ))
        )}
      </Tile>

      <Tile style={styles.stats}>
        <View style={{ flex: 1 }}>
          <Txt size={12} color={t.muted}>
            Hangouts & birthdays
          </Txt>
          <Txt size={16} weight={600} color={t.ink}>
            {m.planCount}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={12} color={t.muted}>
            Next free weekend
          </Txt>
          <Txt size={16} weight={600} color={t.ink}>
            {m.nextFreeWeekend ?? 'None soon'}
          </Txt>
        </View>
      </Tile>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  todayBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 99, justifyContent: 'center', marginRight: 2 },
  selHead: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  smallBtn: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  addBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
});
