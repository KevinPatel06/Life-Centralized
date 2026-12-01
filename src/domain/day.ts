// What belongs in each block of a date (spec §3.1, §3.5, §3.6). Today, Week and Check-in all read this.
import { daysBetween, minutesOf } from '../lib/dates';
import { blockAt, generateDayRecord } from './template';
import type {
  AppState,
  BlockId,
  BlockTimes,
  DayItem,
  DayRecord,
  ISODate,
  ImportedEvent,
  Minutes,
  Move,
  Plan,
  Task,
  TemplatePlan,
  When,
} from './types';

export type DayEntry =
  | { type: 'routine'; key: string; item: DayItem; done: boolean }
  | { type: 'moved'; key: string; item: DayItem; move: Move; done: boolean }
  | { type: 'task'; key: string; task: Task; done: boolean }
  /** `span` is set for a plan that runs over several days: which day of it this date is. */
  | { type: 'plan'; key: string; plan: Plan; sort: number; span?: PlanSpan }
  /** A standing plan. `from` is its usual date this week; `moved` when it was moved to this date for the week. */
  | { type: 'recurring'; key: string; plan: TemplatePlan; sort: number; from: ISODate; moved: boolean }
  | { type: 'event'; key: string; event: ImportedEvent; sort: number };

export type TickEntry = Extract<DayEntry, { done: boolean }>;
export const isTickable = (e: DayEntry): e is TickEntry => 'done' in e;

export interface AssembledBlock { times: BlockTimes; entries: DayEntry[] }

/** The stored record, or one generated from the current template (not saved). */
export function dayRecordFor(s: AppState, date: ISODate): DayRecord {
  return s.days[date] ?? generateDayRecord(s.template, date);
}

/** An event title that names a birthday ("Sam's Birthday", "Mom bday"), whatever calendar it's in. */
export function isBirthdayTitle(title: string): boolean {
  return /birthday|\bb-?day\b/i.test(title);
}

export function inBirthdaysCalendar(s: AppState, e: ImportedEvent): boolean {
  return s.calendar.calendars.some((c) => c.id === e.calendarId && c.isBirthdays);
}

/** From the iPhone Birthdays calendar, or any kept event with "birthday" in its title. */
export function isBirthday(s: AppState, e: ImportedEvent): boolean {
  return isBirthdayTitle(e.title) || inBirthdaysCalendar(s, e);
}

export interface PlanSpan { day: number; of: number }

/** The last day of a plan (its first day for a one-day plan). */
export const planEnd = (p: Plan): ISODate => (p.endDate && p.endDate > p.date ? p.endDate : p.date);

/** Which day of a multi-day plan `date` is, or undefined for a one-day plan or a date outside it. */
export function planSpan(p: Plan, date: ISODate): PlanSpan | undefined {
  const end = planEnd(p);
  if (end === p.date || date < p.date || date > end) return undefined;
  return { day: daysBetween(p.date, date) + 1, of: daysBetween(p.date, end) + 1 };
}

/** "Evening", "Evening · 3 days" on the first day of a long plan, "Day 2 of 3" after it. */
export function planTimeLabel(p: Plan, date: ISODate, label: (w: When) => string): string {
  const span = planSpan(p, date);
  if (!span) return label(p.when);
  return span.day === 1 ? `${label(p.when)} · ${span.of} days` : `Day ${span.day} of ${span.of}`;
}

/** Kept iPhone events on that date: all-day first, then by start. */
export function visibleEvents(s: AppState, date: ISODate): ImportedEvent[] {
  const off = new Set(s.calendar.offCalendars);
  const hidden = new Set(s.calendar.hidden);
  return s.calendar.events
    .filter((e) => e.date === date && !off.has(e.calendarId) && !hidden.has(e.key))
    .sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1));
}

const blockFor = (blocks: BlockTimes[], m: Minutes): BlockId => {
  const at = blockAt(blocks, m);
  return at === 'before' ? 'morning' : at === 'after' ? 'winddown' : at;
};

function placeWhen(blocks: BlockTimes[], w: When): { block: BlockId; sort: number } {
  if (w.kind === 'block') return { block: w.block, sort: blocks.find((b) => b.id === w.block)?.start ?? 0 };
  const start = w.kind === 'at' ? w.time : w.start;
  return { block: blockFor(blocks, start), sort: start };
}

export function assembleDay(s: AppState, date: ISODate): { record: DayRecord; blocks: AssembledBlock[]; allDay: DayEntry[] } {
  const record = dayRecordFor(s, date);
  const byBlock = new Map<BlockId, { ticks: DayEntry[]; timed: DayEntry[] }>(record.blocks.map((b) => [b.id, { ticks: [], timed: [] }]));
  const tick = (block: BlockId, e: DayEntry) => byBlock.get(block)?.ticks.push(e);
  const timed = (block: BlockId, e: DayEntry) => byBlock.get(block)?.timed.push(e);
  const allDay: DayEntry[] = [];

  for (const item of record.items) tick(item.block, { type: 'routine', key: item.id, item, done: !!record.ticks[item.id] });

  for (const move of Object.values(s.moves)) {
    if (move.toDate !== date) continue;
    const item = dayRecordFor(s, move.fromDate).items.find((i) => i.id === move.itemId);
    if (!item) continue;
    const key = `move:${move.id}`;
    tick(move.toBlock, { type: 'moved', key, item, move, done: !!record.ticks[key] });
  }

  for (const task of Object.values(s.tasks)) {
    if (task.planned?.date !== date) continue;
    tick(task.planned.block ?? 'morning', { type: 'task', key: `task:${task.id}`, task, done: !!task.doneAt });
  }

  const planMoves = Object.values(s.planMoves);
  const movedAway = new Set(planMoves.filter((m) => m.fromDate === date && m.toDate !== date).map((m) => m.planId));
  for (const plan of record.plans) {
    if (movedAway.has(plan.id)) continue;
    const { block, sort } = placeWhen(record.blocks, plan.when);
    timed(block, { type: 'recurring', key: `rec:${plan.id}`, plan, sort, from: date, moved: false });
  }
  for (const m of planMoves) {
    if (m.toDate !== date || m.fromDate === date) continue;
    const plan = dayRecordFor(s, m.fromDate).plans.find((p) => p.id === m.planId);
    if (!plan) continue;
    const { block, sort } = placeWhen(record.blocks, plan.when);
    timed(block, { type: 'recurring', key: `rec:${plan.id}:${m.fromDate}`, plan, sort, from: m.fromDate, moved: true });
  }
  for (const plan of Object.values(s.plans)) {
    if (date < plan.date || date > planEnd(plan)) continue;
    const span = planSpan(plan, date);
    if (span && span.day > 1) {
      // Later days of a long plan have no start time of their own: they sit with the all-day things.
      allDay.push({ type: 'plan', key: `plan:${plan.id}`, plan, sort: 0, span });
      continue;
    }
    const { block, sort } = placeWhen(record.blocks, plan.when);
    timed(block, { type: 'plan', key: `plan:${plan.id}`, plan, sort, ...(span ? { span } : {}) });
  }

  for (const event of visibleEvents(s, date)) {
    const entry: DayEntry = { type: 'event', key: `event:${event.key}`, event, sort: 0 };
    // A timed "birthday dinner" keeps its time; only the Birthdays calendar's own entries are forced all day.
    if (event.allDay || inBirthdaysCalendar(s, event)) {
      allDay.push(entry);
      continue;
    }
    const start = minutesOf(new Date(event.start));
    timed(blockFor(record.blocks, start), { ...entry, sort: start });
  }

  const sortOf = (e: DayEntry) => ('sort' in e ? e.sort : 0);
  const blocks = record.blocks.map((times) => {
    const b = byBlock.get(times.id)!;
    return { times, entries: [...b.ticks, ...b.timed.sort((x, y) => sortOf(x) - sortOf(y))] };
  });
  return { record, blocks, allDay };
}
