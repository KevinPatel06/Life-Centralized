// The Week tab as data: one week (past, this or ahead) as a list of days, or a month of plans only.
import { addDays, daysBetween, fromISODate, minutesOf, toISODate, weekStartOf } from '../lib/dates';
import {
  clock,
  clockAmPm,
  dateSpan,
  listJoin,
  monthName,
  shortDate,
  weekRange,
  weekTitle,
  weekdayLetter,
  weekdayName,
  weekdayShort,
  whenLabel,
} from '../lib/format';
import { type CheckinStatus, checkinStatus } from './checkin';
import { type DayEntry, assembleDay, dayRecordFor, isBirthday, isBirthdayTitle, isTickable, planTimeLabel } from './day';
import { goalCounts } from './lifecycle';
import { canTick } from './ticks';
import type { AppState, DayRecord, EventSnapshot, GoalId, ISODate, PlanKind } from './types';

export interface WeekRow { key: string; title: string; subtitle?: string; done: boolean; tickable: boolean }
export type CardKind = PlanKind | 'event' | 'birthday';
export interface WeekCard {
  key: string;
  time: string;
  title: string;
  kind: CardKind;
  source: 'plan' | 'iphone' | 'routine';
  planId?: string;
  eventKey?: string;
  /** A standing plan: its usual date this week, and whether it was moved for this week. */
  standing?: { planId: string; from: ISODate; moved: boolean };
}
/** How a finished day went, from its check-in. */
export interface DayStatus { kind: 'done' | 'partly' | 'skipped' | 'unchecked' | 'rest'; label: string }
export interface WeekDay {
  date: ISODate;
  letter: string;
  short: string;
  dayNum: number;
  name: string;
  dateLabel: string;
  isToday: boolean;
  /** Before today. */
  past: boolean;
  label?: string;
  note?: string;
  backupTags: string[];
  hasPlans: boolean;
  /** No plans that day (routine doesn't count). */
  free: boolean;
  cards: WeekCard[];
  rows: WeekRow[];
  /** The one grey line under a day's plans: its routine, or what happened to it. */
  routine: string;
  status?: DayStatus;
  checkin: CheckinStatus;
}
export interface WeekGoal { id: GoalId; name: string; count: number; target: number }
export interface WeekView {
  offset: number;
  minOffset: number;
  kind: 'past' | 'current' | 'future';
  title: string;
  range: string;
  start: ISODate;
  days: WeekDay[];
  goals: WeekGoal[];
  /** "Free days left: Wed and Sun", or for a past week "6 of 7 days checked in · 1 moved". */
  summary: string;
}

export const MAX_WEEK_OFFSET = 8;
const GOALS: { id: GoalId; name: string }[] = [
  { id: 'gym', name: 'Gym' },
  { id: 'trading', name: 'Trading' },
  { id: 'cardio', name: 'Cardio' },
];

/** The week of the oldest saved day, as an offset from this week (0 when there is no history). */
export function minWeekOffset(s: AppState, today: ISODate): number {
  let first: ISODate | null = null;
  for (const d of Object.keys(s.days)) if (first === null || d < first) first = d;
  if (first === null || first >= today) return 0;
  return -Math.round(daysBetween(weekStartOf(first), weekStartOf(today)) / 7) || 0;
}

function toCard(s: AppState, e: DayEntry, date: ISODate): WeekCard | null {
  if (e.type === 'plan') return { key: e.key, time: planTimeLabel(e.plan, date, whenLabel), title: e.plan.title, kind: e.plan.kind, source: 'plan', planId: e.plan.id };
  if (e.type === 'recurring') {
    return {
      key: e.key,
      time: whenLabel(e.plan.when),
      title: e.plan.title,
      kind: e.plan.kind,
      source: 'routine',
      standing: { planId: e.plan.id, from: e.from, moved: e.moved },
    };
  }
  if (e.type === 'event') {
    const ev = e.event;
    return {
      key: e.key,
      time: ev.allDay ? 'All day' : clockAmPm(minutesOf(new Date(ev.start))),
      title: ev.title,
      kind: isBirthday(s, ev) ? 'birthday' : 'event',
      source: 'iphone',
      eventKey: ev.key,
    };
  }
  return null;
}

/** Past weeks read iPhone events from the day's saved snapshot: the live import starts this week. */
function snapshotCards(s: AppState, events: EventSnapshot[]): { allDay: WeekCard[]; timed: WeekCard[] } {
  const birthdays = new Set(s.calendar.calendars.filter((c) => c.isBirthdays).map((c) => c.title));
  const card = (ev: EventSnapshot): WeekCard => ({
    key: `event:${ev.key}`,
    time: ev.allDay ? 'All day' : clockAmPm(minutesOf(new Date(ev.start))),
    title: ev.title,
    kind: birthdays.has(ev.calendarTitle) || isBirthdayTitle(ev.title) ? 'birthday' : 'event',
    source: 'iphone',
  });
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  return { allDay: sorted.filter((e) => e.allDay).map(card), timed: sorted.filter((e) => !e.allDay).map(card) };
}

/** Plans, standing plans and kept iPhone events on a date: all-day first, then by time. No routine. */
export function dayCards(s: AppState, date: ISODate, today: ISODate): WeekCard[] {
  const day = assembleDay(s, date);
  const entries = day.blocks.flatMap((b) => b.entries);
  if (date < weekStartOf(today)) {
    const snap = snapshotCards(s, day.record.events ?? []);
    const own = [...day.allDay, ...entries].filter((e) => e.type !== 'event').map((e) => toCard(s, e, date));
    return [...snap.allDay, ...own.filter((c): c is WeekCard => !!c), ...snap.timed];
  }
  return [...day.allDay, ...entries].map((e) => toCard(s, e, date)).filter((c): c is WeekCard => !!c);
}

const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

function statusOf(s: AppState, date: ISODate, today: ISODate, record: DayRecord, rows: WeekRow[]): DayStatus | undefined {
  if (date >= today) return undefined;
  const c = record.checkin;
  if (c) {
    const outcomes = Object.values(c.outcomes);
    const doneTasks = Object.values(s.tasks).filter((t) => t.planned?.date === date && t.doneAt).length;
    const done = outcomes.filter((o) => o === 'done').length + doneTasks;
    const total = outcomes.length + doneTasks + c.unplannedTasks.length;
    if (total === 0) return { kind: 'rest', label: 'Rest day' };
    const kind = done === total ? 'done' : done === 0 ? 'skipped' : 'partly';
    return { kind, label: `${cap(kind)} · ${done} of ${total}` };
  }
  if (rows.length === 0) return { kind: 'rest', label: 'Rest day' };
  // Earlier days this week still show the Check in pill instead.
  if (weekStartOf(date) === weekStartOf(today)) return undefined;
  if (!s.days[date]) return { kind: 'unchecked', label: 'Not tracked' };
  return { kind: 'unchecked', label: 'Not checked in' };
}

function routineLine(s: AppState, date: ISODate, today: ISODate, record: DayRecord, rows: WeekRow[]): string {
  if (date > today) return [record.note, ...rows.map((r) => r.title)].filter(Boolean).join(' · ') || 'No routine';
  if (rows.length === 0) return record.note ?? (date < today ? 'Nothing to tick' : 'No routine');
  const c = record.checkin;
  if (!c && date >= weekStartOf(today)) {
    const done = rows.filter((r) => r.done).length;
    return `Routine · ${done} of ${rows.length} done`;
  }
  if (!s.days[date]) return '';
  return rows
    .map((r) => {
      const outcome = c?.outcomes[r.key];
      if (outcome === 'moved') {
        const move = Object.values(s.moves).find((m) => m.fromDate === date && m.itemId === r.key);
        return move ? `${r.title} → ${weekdayShort(move.toDate)}` : `${r.title} moved`;
      }
      if (outcome === 'skipped') return `${r.title} skipped`;
      if (outcome === 'done' || r.done) return `${r.title} ✓`;
      return r.title;
    })
    .join(' · ');
}

function buildDayIn(s: AppState, date: ISODate, today: ISODate, weekRecords: DayRecord[]): WeekDay {
  const day = assembleDay(s, date);
  const record = day.record;
  const tickable = canTick(s, date, today);
  const entries = day.blocks.flatMap((b) => b.entries);
  const cards = dayCards(s, date, today);
  const rows: WeekRow[] = entries.filter(isTickable).map((e) => {
    const title = e.type === 'task' ? e.task.title : e.item.title;
    const subtitle =
      e.type === 'moved'
        ? `Moved from ${weekdayShort(e.move.fromDate)}`
        : e.type === 'routine'
          ? [e.item.time !== undefined ? clock(e.item.time) : null, e.item.minimum].filter(Boolean).join(' · ')
          : '';
    return { key: e.key, title, ...(subtitle ? { subtitle } : {}), done: e.done, tickable };
  });
  const backupTags = weekRecords.flatMap((r) => r.items.filter((it) => it.backup?.date === date).map((it) => `${it.title} backup`));
  const status = statusOf(s, date, today, record, rows);
  return {
    date,
    letter: weekdayLetter(date),
    short: weekdayShort(date),
    dayNum: Number(date.slice(8)),
    name: weekdayName(date),
    dateLabel: shortDate(date),
    isToday: date === today,
    past: date < today,
    ...(record.label ? { label: record.label } : {}),
    ...(record.note ? { note: record.note } : {}),
    backupTags,
    hasPlans: cards.length > 0,
    free: cards.length === 0,
    cards,
    rows,
    routine: routineLine(s, date, today, record, rows),
    ...(status ? { status } : {}),
    checkin: checkinStatus(s, date, today),
  };
}

/** One date, for the day sheet. */
export function buildDay(s: AppState, now: Date, date: ISODate): WeekDay {
  const start = weekStartOf(date);
  const records = Array.from({ length: 7 }, (_, i) => dayRecordFor(s, addDays(start, i)));
  return buildDayIn(s, date, toISODate(now), records);
}

function goalsFor(s: AppState, start: ISODate, kind: WeekView['kind']): WeekGoal[] {
  if (kind === 'past' && s.weeks[start]) {
    const saved = s.weeks[start].goals;
    return GOALS.map((g) => ({ ...g, count: saved[g.id].count, target: saved[g.id].target }));
  }
  const counts = kind === 'future' ? { gym: 0, trading: 0, cardio: 0 } : goalCounts(s, start);
  return GOALS.map((g) => ({ ...g, count: counts[g.id], target: s.goalTargets[g.id] }));
}

function summaryFor(s: AppState, kind: WeekView['kind'], days: WeekDay[]): string {
  if (kind === 'past') {
    const checked = days.filter((d) => s.days[d.date]?.checkin).length;
    const outcomes = days.flatMap((d) => Object.values(s.days[d.date]?.checkin?.outcomes ?? {}));
    const moved = outcomes.filter((o) => o === 'moved').length;
    const skipped = outcomes.filter((o) => o === 'skipped').length;
    return [`${checked} of 7 days checked in`, moved ? `${moved} moved` : '', skipped ? `${skipped} skipped` : ''].filter(Boolean).join(' · ');
  }
  const free = days.filter((d) => d.free && (kind === 'future' || !d.past)).map((d) => d.short);
  if (kind === 'current') return free.length ? `Free days left: ${listJoin(free)}` : 'No free days left this week';
  return free.length ? `Free days: ${listJoin(free)}` : 'No free days';
}

export function buildWeek(s: AppState, now: Date, offset: number): WeekView {
  const today = toISODate(now);
  const minOffset = minWeekOffset(s, today);
  const off = Math.min(MAX_WEEK_OFFSET, Math.max(minOffset, Math.round(offset)));
  const start = addDays(weekStartOf(today), 7 * off);
  const kind: WeekView['kind'] = off < 0 ? 'past' : off === 0 ? 'current' : 'future';
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const records = dates.map((d) => dayRecordFor(s, d));
  const days = dates.map((date) => buildDayIn(s, date, today, records));
  return {
    offset: off,
    minOffset,
    kind,
    title: weekTitle(off),
    range: weekRange(start),
    start,
    days,
    goals: goalsFor(s, start, kind),
    summary: summaryFor(s, kind, days),
  };
}

// ——— Month: plans, birthdays and kept iPhone events, but never the routine, so free days stand out ———

/** The kinds the month grid shows: lunches and dinners count as hangouts, iPhone events as "other" (blue). */
export const MONTH_KINDS: CardKind[] = ['hangout', 'birthday', 'other'];
const monthKind = (k: CardKind): CardKind => (k === 'lunch' || k === 'dinner' ? 'hangout' : k === 'event' ? 'other' : k);

export interface MonthDay { date: ISODate; dayNum: number; inMonth: boolean; isToday: boolean; past: boolean; kinds: CardKind[] }
export interface MonthView {
  offset: number;
  minOffset: number;
  maxOffset: number;
  title: string;
  year: number;
  /** Rows of 7, Monday first. */
  weeks: MonthDay[][];
  /** Plans and birthdays in the month (standing plans from the routine don't count). */
  planCount: number;
  /** "Dec 26 – 27", the next Saturday and Sunday with no plans. */
  nextFreeWeekend?: string;
}

export const MAX_MONTH_OFFSET = 12;
/** How far ahead to look for a free weekend. */
const FREE_WEEKEND_WEEKS = 26;

const firstOfMonth = (today: ISODate, offset: number): ISODate => {
  const d = fromISODate(today);
  return toISODate(new Date(d.getFullYear(), d.getMonth() + offset, 1));
};

export function minMonthOffset(s: AppState, today: ISODate): number {
  let first: ISODate | null = null;
  for (const d of Object.keys(s.days)) if (first === null || d < first) first = d;
  if (first === null || first >= today) return 0;
  const a = fromISODate(first);
  const b = fromISODate(today);
  return -((b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())) || 0;
}

export function nextFreeWeekend(s: AppState, today: ISODate): string | undefined {
  let sat = addDays(weekStartOf(today), 5);
  if (sat < today) sat = addDays(sat, 7);
  for (let i = 0; i < FREE_WEEKEND_WEEKS; i++, sat = addDays(sat, 7)) {
    const sun = addDays(sat, 1);
    if (dayCards(s, sat, today).length === 0 && dayCards(s, sun, today).length === 0) return dateSpan(sat, sun);
  }
  return undefined;
}

export function buildMonth(s: AppState, now: Date, offset: number): MonthView {
  const today = toISODate(now);
  const minOffset = minMonthOffset(s, today);
  const off = Math.min(MAX_MONTH_OFFSET, Math.max(minOffset, Math.round(offset)));
  const first = firstOfMonth(today, off);
  const month = fromISODate(first).getMonth();
  const weeks: MonthDay[][] = [];
  let planCount = 0;
  for (let w = weekStartOf(first); fromISODate(w).getMonth() === month || w < first; w = addDays(w, 7)) {
    const row: MonthDay[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(w, i);
      const inMonth = fromISODate(date).getMonth() === month;
      const kinds = dayCards(s, date, today)
        .filter((c) => c.source !== 'routine')
        .map((c) => monthKind(c.kind))
        .filter((k) => MONTH_KINDS.includes(k));
      if (inMonth) planCount += kinds.length;
      row.push({ date, dayNum: Number(date.slice(8)), inMonth, isToday: date === today, past: date < today, kinds });
    }
    weeks.push(row);
  }
  const free = nextFreeWeekend(s, today);
  return {
    offset: off,
    minOffset,
    maxOffset: MAX_MONTH_OFFSET,
    title: monthName(first),
    year: fromISODate(first).getFullYear(),
    weeks,
    planCount,
    ...(free ? { nextFreeWeekend: free } : {}),
  };
}
