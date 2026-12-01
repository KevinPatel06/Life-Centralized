// Week tab pieces (Bento): the goals tile, one row per day, plan chips, and the month grid (plans, no routine).
import { Pressable, StyleSheet, View } from 'react-native';

import type { DayStatus, MonthDay, MonthView, WeekCard, WeekDay, WeekGoal, WeekRow } from '../domain/week';
import { weekdayShort } from '../lib/format';
import { Icon, type IconName } from './Icon';
import { Tile } from './kit';
import { type Theme, planTint } from './theme';
import { useTheme } from './ThemeContext';
import { Txt } from './Txt';

export function cardLook(kind: WeekCard['kind']): IconName {
  if (kind === 'birthday') return 'cake';
  if (kind === 'event') return 'phone';
  return kind === 'lunch' || kind === 'dinner' ? 'fork' : kind === 'hangout' ? 'users' : 'star';
}

/** Gym / Trading / Cardio with thin bars, and one quiet line under them. */
export function GoalsTile({ goals, summary }: { goals: WeekGoal[]; summary: string }) {
  const t = useTheme();
  return (
    <Tile style={{ paddingVertical: 14, gap: 12 }}>
      <View style={styles.goals}>
        {goals.map((g) => {
          const met = g.target > 0 && g.count >= g.target;
          const pct = g.target > 0 ? Math.min(100, (g.count / g.target) * 100) : 0;
          return (
            <View key={g.id} style={{ flex: 1 }} accessible accessibilityLabel={`${g.name}: ${g.count} of ${g.target}`}>
              <View style={styles.goalHead}>
                <Txt size={13} color={t.muted}>
                  {g.name}
                </Txt>
                <Txt size={13} weight={600} color={t.ink}>
                  {g.count} of {g.target}
                </Txt>
              </View>
              <View style={[styles.track, { backgroundColor: t.miniTrack }]}>
                <View style={[styles.fill, { width: `${pct}%`, backgroundColor: met ? t.doneCheck : t.accent }]} />
              </View>
            </View>
          );
        })}
      </View>
      <Txt size={13} color={t.muted}>
        {summary}
      </Txt>
    </Tile>
  );
}

/** A colored chip for a plan: "7:45 PM · Haircut", or just the title for all-day ones. */
export function PlanChip({ card }: { card: WeekCard }) {
  const t = useTheme();
  const tint = planTint(card.kind, t);
  const text = card.time === 'All day' ? card.title : `${card.time} · ${card.title}`;
  return (
    <View style={[styles.chip, { backgroundColor: tint.bg }]}>
      <Txt size={12.5} weight={600} color={tint.ink} numberOfLines={1}>
        {text}
      </Txt>
    </View>
  );
}

function statusColors(kind: DayStatus['kind'], t: Theme): { bg: string; ink: string; border?: string } {
  if (kind === 'done') return { bg: t.tint.hangout.bg, ink: t.tint.hangout.ink };
  if (kind === 'partly') return { bg: t.tint.food.bg, ink: t.tint.food.ink };
  if (kind === 'unchecked') return { bg: 'transparent', ink: t.muted, border: t.tick };
  return { bg: t.chipSomeBg, ink: t.chipSomeInk };
}

export function StatusChip({ status }: { status: DayStatus }) {
  const t = useTheme();
  const c = statusColors(status.kind, t);
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }, c.border ? { borderWidth: 1.5, borderColor: c.border, paddingVertical: 2 } : null]}>
      <Txt size={12.5} weight={700} color={c.ink} numberOfLines={1}>
        {status.label}
      </Txt>
    </View>
  );
}

const MAX_CHIPS = 2;

/** One day in the Week list: plans in color (or "Free"), the routine in one grey line. */
export function DayRow({ day, first, onPress, onCheckin }: { day: WeekDay; first: boolean; onPress: () => void; onCheckin: () => void }) {
  const t = useTheme();
  const extra = day.cards.length - MAX_CHIPS;
  const pending = day.checkin.state === 'pending';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${day.name} ${day.dateLabel}. ${day.free ? 'Free' : day.cards.map((c) => c.title).join(', ')}. ${day.routine}`}
      accessibilityHint="Opens the day"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && { borderTopWidth: 1, borderTopColor: t.line }, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.dayLabel}>
        <Txt size={12} weight={700} color={day.isToday ? t.accentText : t.muted}>
          {day.short.toUpperCase()}
        </Txt>
        <Txt size={20} weight={700} color={t.ink}>
          {day.dayNum}
        </Txt>
      </View>
      <View style={styles.rowBody}>
        <View style={styles.chips}>
          {day.status ? <StatusChip status={day.status} /> : null}
          {day.cards.slice(0, MAX_CHIPS).map((c) => (
            <PlanChip key={c.key} card={c} />
          ))}
          {extra > 0 ? (
            <Txt size={12.5} weight={600} color={t.muted}>
              +{extra}
            </Txt>
          ) : null}
          {day.free && !day.status ? (
            <Txt size={14} weight={700} color={t.freeInk}>
              Free{day.past ? '' : ' · nothing planned'}
            </Txt>
          ) : null}
        </View>
        {day.routine ? (
          <Txt size={12.5} color={t.muted} numberOfLines={1}>
            {day.routine}
          </Txt>
        ) : null}
      </View>
      {pending ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Check in ${day.name}`}
          onPress={onCheckin}
          hitSlop={8}
          style={[styles.checkin, { backgroundColor: t.nowChip }]}
        >
          <Txt size={12} weight={700} color={t.nowChipInk}>
            Check in
          </Txt>
        </Pressable>
      ) : (
        <Icon name="right" size={16} color={t.tick} strokeWidth={2.4} />
      )}
    </Pressable>
  );
}

/** A routine item with a round tick, for the day sheet. */
export function RoutineRow({ row, onPress, first }: { row: WeekRow; onPress: () => void; first: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: row.done, disabled: !row.tickable }}
      accessibilityLabel={row.title}
      disabled={!row.tickable}
      onPress={onPress}
      style={[styles.tickRow, !first && { borderTopWidth: 1, borderTopColor: t.line }]}
    >
      <View style={[styles.mk, { borderColor: row.done ? t.tickOn : t.tick, backgroundColor: row.done ? t.tickOn : 'transparent', opacity: row.tickable || row.done ? 1 : 0.6 }]}>
        {row.done ? <Icon name="check" size={12} color={t.tickMark} strokeWidth={3.4} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={15} weight={500} color={row.done ? t.muted : t.ink} style={row.done ? { textDecorationLine: 'line-through' } : undefined}>
          {row.title}
        </Txt>
        {row.subtitle ? (
          <Txt size={12} color={t.muted}>
            {row.subtitle}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
}

function sourceLine(card: WeekCard): string {
  if (card.source === 'iphone') return ' · iPhone calendar';
  if (card.source !== 'routine') return '';
  if (card.standing?.moved) return ` · moved from ${weekdayShort(card.standing.from)} this week`;
  return ' · every week';
}

/** A plan in the day sheet or under the month: a colored bar, title and time. */
export function PlanLine({ card, onPress, first, hint }: { card: WeekCard; onPress?: () => void; first: boolean; hint?: string }) {
  const t = useTheme();
  const tint = planTint(card.kind, t);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      {...(hint ? { accessibilityHint: hint } : {})}
      style={({ pressed }) => [styles.planLine, !first && { borderTopWidth: 1, borderTopColor: t.line }, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.bar, { backgroundColor: tint.dot }]} />
      <View style={{ flex: 1 }}>
        <Txt size={15} weight={600} color={t.ink} numberOfLines={2}>
          {card.title}
        </Txt>
        <Txt size={12.5} color={t.muted}>
          {card.time}
          {sourceLine(card)}
          {hint && card.standing ? ' · tap to move' : ''}
        </Txt>
      </View>
      <Icon name={cardLook(card.kind)} size={16} color={t.muted} />
    </Pressable>
  );
}

const MAX_DOTS = 3;

/** The month of hangouts, birthdays and other plans. Days with one get a soft fill and a dot each; the rest are just the number. */
export function MonthGrid({ month, selected, onSelect }: { month: MonthView; selected: string; onSelect: (d: MonthDay) => void }) {
  const t = useTheme();
  return (
    <Tile style={{ paddingHorizontal: 8, paddingTop: 12, paddingBottom: 8 }}>
      <View style={styles.weekHead}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
          <Txt key={i} size={11} weight={700} color={t.muted} style={styles.headCell}>
            {l}
          </Txt>
        ))}
      </View>
      <View style={{ gap: 2 }}>
        {month.weeks.map((week) => (
          <View key={week[0].date} style={styles.weekRow}>
            {week.map((d) => {
              const busy = d.kinds.length > 0;
              const isSel = d.date === selected;
              const bg = d.isToday ? t.accent : busy ? t.fieldBg : 'transparent';
              const ink = d.isToday ? t.ringInk : !d.inMonth ? t.tick : busy ? t.ink : t.muted;
              return (
                <Pressable
                  key={d.date}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSel }}
                  accessibilityLabel={`${d.date}, ${busy ? d.kinds.map((k) => (k === 'birthday' ? 'birthday' : k === 'hangout' ? 'hangout' : 'other plan')).join(', ') : 'nothing'}`}
                  onPress={() => onSelect(d)}
                  style={[styles.cell, { backgroundColor: bg }, isSel && !d.isToday && { borderWidth: 2, borderColor: t.ink }]}
                >
                  <Txt size={16} weight={busy || d.isToday ? 700 : 500} color={ink}>
                    {d.dayNum}
                  </Txt>
                  <View style={styles.dots}>
                    {d.kinds.slice(0, MAX_DOTS).map((k, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: d.isToday ? t.ringInk : planTint(k, t).dot, opacity: d.inMonth ? 1 : 0.5 }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Tile>
  );
}

export function MonthLegend() {
  const t = useTheme();
  const items: [string, string][] = [
    ['Hangouts', t.tint.hangout.dot],
    ['Birthdays', t.tint.birthday.dot],
    ['Other', t.tint.other.dot],
  ];
  return (
    <View style={styles.legend}>
      {items.map(([label, color]) => (
        <View key={label} style={styles.legendItem}>
          <View style={[styles.dot, { width: 8, height: 8, backgroundColor: color }]} />
          <Txt size={12} color={t.muted}>
            {label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  goals: { flexDirection: 'row', gap: 14 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { marginTop: 6, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  chip: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, maxWidth: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingVertical: 8 },
  dayLabel: { width: 42 },
  rowBody: { flex: 1, gap: 4, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  checkin: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99 },
  tickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
  mk: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  planLine: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingVertical: 6 },
  bar: { width: 4, height: 28, borderRadius: 2 },
  weekHead: { flexDirection: 'row', paddingBottom: 6 },
  headCell: { flex: 1, textAlign: 'center' },
  weekRow: { flexDirection: 'row', gap: 2 },
  cell: { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 5 },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingHorizontal: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
