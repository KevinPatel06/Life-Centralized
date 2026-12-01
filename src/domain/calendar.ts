// iPhone calendar rules (spec §3.5 write-back, §3.6 import and keep, §4 heads-up). Pure; the phone calls live in src/data.
import { addDays, daysBetween, fromISODate, minutesOf, toISODate, weekStartOf } from '../lib/dates';
import { clockAmPm, shortDate, weekdayName, weekdayShort } from '../lib/format';
import { dayRecordFor, isBirthday, isBirthdayTitle, planEnd, visibleEvents } from './day';
import type { AppState, DayRecord, EventSnapshot, ISODate, ImportedCalendar, ImportedEvent, Plan, PlanAlert } from './types';

export const CENTRALIZED = 'Centralized';
const DEFAULT_COLOR = '#66707C';
/** How far ahead the birthday / anniversary heads-up looks. */
export const HEADS_UP_DAYS = 7;

export interface RawCalendar { id: string; title: string; color?: string; type?: string; allowsModifications?: boolean }
export interface RawEvent { id: string; calendarId: string; title: string; startDate: string | Date; endDate: string | Date; allDay: boolean }

const iso = (d: string | Date) => new Date(d).toISOString();

/** Replace the imported calendars and events with a fresh read, keeping the owner's keep choices. */
export function mergeImport(s: AppState, cals: RawCalendar[], events: RawEvent[], now: Date): AppState {
  const own = (c: RawCalendar) => c.title === CENTRALIZED || c.id === s.settings.centralizedCalendarId;
  const calendars: ImportedCalendar[] = cals
    .filter((c) => !own(c))
    .map((c) => ({ id: c.id, title: c.title, color: c.color || DEFAULT_COLOR, isBirthdays: c.type === 'birthdays' }));
  const known = new Set(calendars.map((c) => c.id));
  const imported: ImportedEvent[] = events
    .filter((e) => known.has(e.calendarId))
    .map((e) => {
      const start = iso(e.startDate);
      return {
        key: `${e.id}|${start}`,
        eventId: e.id,
        calendarId: e.calendarId,
        title: e.title,
        start,
        end: iso(e.endDate),
        allDay: e.allDay,
        date: toISODate(new Date(start)),
      };
    });
  const same =
    s.calendar.imported &&
    JSON.stringify(s.calendar.calendars) === JSON.stringify(calendars) &&
    JSON.stringify(s.calendar.events) === JSON.stringify(imported);
  // A year of events is a big record: leave it alone when nothing changed, so a re-read costs no write.
  const next: AppState = same
    ? s
    : { ...s, calendar: { ...s.calendar, imported: true, calendars, events: imported, syncedAt: now.toISOString() } };
  return snapshotWeek(next, toISODate(now));
}

/** History: keep a copy of the kept events on this week's day records up to today. */
function snapshotWeek(s: AppState, today: ISODate): AppState {
  const titles = new Map(s.calendar.calendars.map((c) => [c.id, c.title]));
  let days: Record<ISODate, DayRecord> | null = null;
  for (let d = weekStartOf(today); d <= today; d = addDays(d, 1)) {
    const record = s.days[d];
    if (!record) continue;
    const events: EventSnapshot[] = visibleEvents(s, d).map((e) => ({
      key: e.key,
      title: e.title,
      start: e.start,
      end: e.end,
      allDay: e.allDay,
      calendarTitle: titles.get(e.calendarId) ?? '',
    }));
    if (JSON.stringify(record.events ?? []) === JSON.stringify(events)) continue;
    days = days ?? { ...s.days };
    days[d] = { ...record, events };
  }
  return days ? { ...s, days } : s;
}

const toggle = (list: string[], value: string, present: boolean) =>
  present ? (list.includes(value) ? list : [...list, value]) : list.filter((v) => v !== value);

export function setCalendarKept(s: AppState, calendarId: string, keep: boolean): AppState {
  return { ...s, calendar: { ...s.calendar, offCalendars: toggle(s.calendar.offCalendars, calendarId, !keep) } };
}

export function setEventKept(s: AppState, key: string, keep: boolean): AppState {
  return { ...s, calendar: { ...s.calendar, hidden: toggle(s.calendar.hidden, key, !keep) } };
}

export function eventWhen(e: ImportedEvent): string {
  const day = `${weekdayShort(e.date)}, ${shortDate(e.date)}`;
  return `${day} · ${e.allDay ? 'All day' : clockAmPm(minutesOf(new Date(e.start)))}`;
}

export interface CalendarGroupEvent {
  key: string;
  title: string;
  when: string;
  kept: boolean;
  /** Its own calendar is kept. Off means the row can't be checked. */
  on: boolean;
}
export interface CalendarGroup {
  id: string;
  title: string;
  color: string;
  on: boolean;
  kept: number;
  total: number;
  events: CalendarGroupEvent[];
  /** The iPhone calendar the switch turns on and off. Unset for a Birthdays group made only of borrowed events. */
  calendarId?: string;
  /** Events from other calendars shown here because their title says "birthday". The switch keeps or hides them one by one. */
  borrowed: string[];
}

const BIRTHDAYS_GROUP = 'birthdays';
const BIRTHDAY_COLOR = '#BE185D';

/**
 * The iPhone calendar screen: each calendar with its events and what is kept.
 * An event with "birthday" in its title is listed under Birthdays, whatever calendar it came from.
 */
export function calendarGroups(s: AppState): { groups: CalendarGroup[]; kept: number; total: number } {
  const off = new Set(s.calendar.offCalendars);
  const hidden = new Set(s.calendar.hidden);
  const birthdayCals = new Set(s.calendar.calendars.filter((c) => c.isBirthdays).map((c) => c.id));
  const borrowed = (e: ImportedEvent) => !birthdayCals.has(e.calendarId) && isBirthdayTitle(e.title);
  const row = (e: ImportedEvent): CalendarGroupEvent => {
    const on = !off.has(e.calendarId);
    return { key: e.key, title: e.title, when: eventWhen(e), kept: on && !hidden.has(e.key), on };
  };
  const byStart = (a: ImportedEvent, b: ImportedEvent) => a.start.localeCompare(b.start);
  const extra = s.calendar.events.filter(borrowed);

  const groups: CalendarGroup[] = s.calendar.calendars.map((c) => {
    const own = s.calendar.events.filter((e) => e.calendarId === c.id && !borrowed(e));
    const evs = [...own, ...(c.isBirthdays ? extra : [])].sort(byStart).map(row);
    return {
      id: c.id,
      title: c.title,
      color: c.color,
      on: !off.has(c.id),
      kept: evs.filter((e) => e.kept).length,
      total: evs.length,
      events: evs,
      calendarId: c.id,
      borrowed: c.isBirthdays ? extra.map((e) => e.key) : [],
    };
  });
  // No iPhone Birthdays calendar (or it isn't shared): the birthday-titled events still get a group of their own.
  if (birthdayCals.size === 0 && extra.length > 0) {
    const evs = [...extra].sort(byStart).map(row);
    groups.push({
      id: BIRTHDAYS_GROUP,
      title: 'Birthdays',
      color: BIRTHDAY_COLOR,
      on: evs.some((e) => e.kept),
      kept: evs.filter((e) => e.kept).length,
      total: evs.length,
      events: evs,
      borrowed: extra.map((e) => e.key),
    });
  }
  groups.sort((a, b) => a.title.localeCompare(b.title));
  return { groups, kept: groups.reduce((n, g) => n + g.kept, 0), total: groups.reduce((n, g) => n + g.total, 0) };
}

/** A group's switch: its calendar on or off, and its borrowed birthdays kept or hidden with it. */
export function setGroupKept(s: AppState, g: Pick<CalendarGroup, 'calendarId' | 'borrowed'>, keep: boolean): AppState {
  let next = g.calendarId ? setCalendarKept(s, g.calendarId, keep) : s;
  for (const key of g.borrowed) next = setEventKept(next, key, keep);
  return next;
}

/** "Mom's birthday is Thursday · in 3 days" for the next kept birthday or anniversary within 7 days. */
export function headsUp(s: AppState, today: ISODate): string | undefined {
  for (let i = 0; i <= HEADS_UP_DAYS; i++) {
    const date = addDays(today, i);
    const hit = visibleEvents(s, date).find((e) => isBirthday(s, e) || (e.allDay && /anniversary/i.test(e.title)));
    if (!hit) continue;
    const ahead = daysBetween(today, date);
    const when = ahead === 0 ? 'today' : ahead === 1 ? 'tomorrow' : `${weekdayName(date)} · in ${ahead} days`;
    return `${hit.title} is ${when}`;
  }
  return undefined;
}

/** The start and end written to the Centralized calendar for a plan. A long plan ends on its last day. */
export function planEventTimes(s: AppState, p: Plan): { start: Date; end: Date } {
  const on = (date: ISODate) => {
    const day = fromISODate(date);
    return (m: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m);
  };
  const at = on(p.date);
  const w = p.when;
  let startMin: number;
  let endMin: number;
  if (w.kind === 'at') [startMin, endMin] = [w.time, w.time + 60];
  else if (w.kind === 'range') [startMin, endMin] = [w.start, w.end];
  else {
    const times = dayRecordFor(s, p.date).blocks.find((b) => b.id === w.block)!;
    [startMin, endMin] = [times.start, times.end ?? 23 * 60 + 59];
  }
  const last = planEnd(p);
  if (last === p.date) return { start: at(startMin), end: at(endMin) };
  // Several days: from its start on the first day to the same end time on the last (or the end of that day).
  return { start: at(startMin), end: on(last)(w.kind === 'range' ? w.end : 23 * 60 + 59) };
}

const ALERT_DAYS_BEFORE: Record<PlanAlert, number> = { dayOf: 0, dayBefore: 1, twoDaysBefore: 2 };
/** Alerts go off at 9 AM. */
export const ALERT_MINUTES = 9 * 60;

/**
 * The alarm for a plan's iPhone event, as minutes from the event's start (negative is before it).
 * Always a list: an empty one clears an alert the event had before.
 */
export function planAlarms(s: AppState, p: Plan): { relativeOffset: number }[] {
  if (!p.alert) return [];
  const { start } = planEventTimes(s, p);
  const day = fromISODate(p.date);
  const at = new Date(day.getFullYear(), day.getMonth(), day.getDate() - ALERT_DAYS_BEFORE[p.alert], 0, ALERT_MINUTES);
  return [{ relativeOffset: Math.round((at.getTime() - start.getTime()) / 60000) }];
}

export function planPhoneAction(p: Plan): 'create' | 'update' | 'delete' | 'none' {
  if (p.addToCalendar) return p.calendarEventId ? 'update' : 'create';
  return p.calendarEventId ? 'delete' : 'none';
}

/** Remember (or forget) the iPhone event a plan was written to. */
export function setPlanEventId(s: AppState, planId: string, eventId: string | undefined): AppState {
  const plan = s.plans[planId];
  if (!plan || plan.calendarEventId === eventId) return s;
  const { calendarEventId: _old, ...rest } = plan;
  return { ...s, plans: { ...s.plans, [planId]: eventId ? { ...rest, calendarEventId: eventId } : rest } };
}
