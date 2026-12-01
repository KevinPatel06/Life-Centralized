import { localISO, routineState } from '../test/fixtures';
import { openDays } from './lifecycle';
import { moveStandingPlan } from './plans';
import type { AppState } from './types';
import { generateDayRecord } from './template';
import { buildDay, buildMonth, buildWeek, minWeekOffset, nextFreeWeekend } from './week';

const wednesday = new Date(2026, 10, 4, 12, 0);

function state(): AppState {
  const s = routineState();
  s.template.days[1].items = [{ id: 'tu', block: 'morning', title: 'Item T' }];
  s.template.days[3].items = [{ id: 'th', block: 'morning', title: 'Item H' }];
  s.template.days[4].plans = [{ id: 'fr', title: 'Recurring F', when: { kind: 'block', block: 'evening' }, kind: 'hangout' }];
  return openDays(s, '2026-11-04');
}

test('titles and ranges, with the offset kept within 8 weeks', () => {
  const s = state();
  expect(buildWeek(s, wednesday, 0)).toMatchObject({ title: 'This week', range: 'Nov 2 – 8', start: '2026-11-02', offset: 0 });
  expect(buildWeek(s, wednesday, 9)).toMatchObject({ title: 'In 8 weeks', offset: 8, start: '2026-12-28' });
  expect(buildWeek(s, wednesday, -1).offset).toBe(0);
});

test('day cards list all-day first, then by time', () => {
  const s = state();
  s.plans = { p1: { id: 'p1', title: 'Plan 1', date: '2026-11-03', when: { kind: 'at', time: 20 * 60 }, kind: 'dinner', note: '', addToCalendar: false, createdAt: 'x' } };
  s.calendar = {
    ...s.calendar,
    calendars: [{ id: 'cal-a', title: 'Cal A', color: '#000', isBirthdays: false }],
    events: [{ key: 'ad', eventId: 'ad', calendarId: 'cal-a', title: 'All-day A', start: localISO(2026, 11, 3), end: localISO(2026, 11, 4), allDay: true, date: '2026-11-03' }],
  };
  const tuesday = buildWeek(s, wednesday, 0).days[1];
  expect(tuesday.cards).toEqual([
    { key: 'event:ad', time: 'All day', title: 'All-day A', kind: 'event', source: 'iphone', eventKey: 'ad' },
    { key: 'plan:p1', time: '8:00 PM', title: 'Plan 1', kind: 'dinner', source: 'plan', planId: 'p1' },
  ]);
  expect(tuesday.hasPlans).toBe(true);
});

test('a backup slot shows a tag on its day', () => {
  const days = buildWeek(state(), wednesday, 0).days;
  expect(days[3].backupTags).toEqual(['Item E backup']);
  expect(days[0].backupTags).toEqual([]);
});

test('rows can be ticked only for today and earlier this week', () => {
  const s = state();
  const week = buildWeek(s, wednesday, 0);
  expect(week.days[1].rows).toEqual([{ key: 'tu', title: 'Item T', done: false, tickable: true }]);
  expect(week.days[3].rows[0].tickable).toBe(false);
  expect(week.days[2].isToday).toBe(true);
  expect(buildWeek(s, wednesday, 1).days.flatMap((d) => d.rows).every((r) => !r.tickable)).toBe(true);
});

test('future weeks show the template with goals at zero and save nothing', () => {
  const s = state();
  s.days['2026-11-02'] = { ...s.days['2026-11-02'], ticks: { m: 'x' } };
  expect(buildWeek(s, wednesday, 0).goals).toEqual([
    { id: 'gym', name: 'Gym', count: 1, target: 3 },
    { id: 'trading', name: 'Trading', count: 0, target: 2 },
    { id: 'cardio', name: 'Cardio', count: 0, target: 3 },
  ]);
  const next = buildWeek(s, wednesday, 1);
  expect(next.goals.map((g) => g.count)).toEqual([0, 0, 0]);
  expect(next.days[0].rows.map((r) => r.title)).toEqual(['Item M', 'Item E']);
  expect(s.days['2026-11-09']).toBeUndefined();
});

test('a day with only a recurring plan has plans', () => {
  const friday = buildWeek(state(), wednesday, 0).days[4];
  expect(friday.hasPlans).toBe(true);
  expect(friday.cards).toEqual([
    { key: 'rec:fr', time: 'Evening', title: 'Recurring F', kind: 'hangout', source: 'routine', standing: { planId: 'fr', from: '2026-11-06', moved: false } },
  ]);
});

test('days carry their check-in status', () => {
  const days = buildWeek(state(), wednesday, 0).days;
  expect(days[0].checkin).toEqual({ state: 'pending' });
  expect(days[3].checkin).toEqual({ state: 'none' });
});

// ——— History, free days and the month view ———

function withLastWeek(): AppState {
  const s = state();
  const mon = generateDayRecord(s.template, '2026-10-26');
  mon.ticks = { m: 'x' };
  mon.checkin = { at: 'x', answers: { morning: 'done', evening: 'skipped' }, outcomes: { m: 'done', e: 'moved' }, unplannedTasks: [] };
  mon.events = [{ key: 'ev|1', title: 'Event Past', start: localISO(2026, 10, 26, 19), end: localISO(2026, 10, 26, 20), allDay: false, calendarTitle: 'Cal A' }];
  const thu = generateDayRecord(s.template, '2026-10-29');
  thu.notCheckedIn = true;
  s.days = { ...s.days, '2026-10-26': mon, '2026-10-29': thu };
  s.moves = { mv: { id: 'mv', fromDate: '2026-10-26', itemId: 'e', toDate: '2026-10-29', toBlock: 'evening', at: 'x' } };
  s.weeks = { '2026-10-26': { weekStart: '2026-10-26', goals: { gym: { count: 1, target: 3 }, trading: { count: 0, target: 2 }, cardio: { count: 0, target: 3 } } } };
  return s;
}

test('you can go back as far as the oldest saved day', () => {
  expect(minWeekOffset(state(), '2026-11-04')).toBe(0);
  const s = withLastWeek();
  expect(minWeekOffset(s, '2026-11-04')).toBe(-1);
  expect(buildWeek(s, wednesday, -5)).toMatchObject({ offset: -1, minOffset: -1, kind: 'past', title: 'Last week', range: 'Oct 26 – Nov 1' });
});

test('a past week shows how each day went, its saved goals, and a recap', () => {
  const week = buildWeek(withLastWeek(), wednesday, -1);
  const [mon, , , thu, fri] = week.days;
  expect(mon.status).toEqual({ kind: 'partly', label: 'Partly · 1 of 2' });
  expect(mon.routine).toBe('Item M ✓ · Item E → Thu');
  expect(mon.cards.map((c) => c.title)).toEqual(['Event Past']);
  expect(mon.free).toBe(false);
  expect(thu.status).toEqual({ kind: 'unchecked', label: 'Not checked in' });
  expect(thu.routine).toBe('Item H · Item E');
  expect(fri.status).toEqual({ kind: 'rest', label: 'Rest day' });
  expect(week.goals.map((g) => `${g.count}/${g.target}`)).toEqual(['1/3', '0/2', '0/3']);
  expect(week.summary).toBe('1 of 7 days checked in · 1 moved');
  expect(week.days.flatMap((d) => d.rows).every((r) => !r.tickable)).toBe(true);
});

test('a past day with routine but no check-in reads "Not checked in"', () => {
  const s = withLastWeek();
  const mon = s.days['2026-10-26'];
  const { checkin: _c, ...rest } = mon;
  s.days['2026-10-26'] = { ...rest, notCheckedIn: true };
  expect(buildWeek(s, wednesday, -1).days[0].status).toEqual({ kind: 'unchecked', label: 'Not checked in' });
  expect(buildWeek(s, wednesday, -1).days[0].routine).toBe('Item M ✓ · Item E');
});

test('this week: free days from today on, and a routine count for today', () => {
  const s = state();
  s.plans = { p1: { id: 'p1', title: 'Plan 1', date: '2026-11-06', when: { kind: 'at', time: 19 * 60 }, kind: 'dinner', note: '', addToCalendar: false, createdAt: 'x' } };
  const week = buildWeek(s, wednesday, 0);
  expect(week.kind).toBe('current');
  // Friday has Plan 1 and the recurring plan; Wed, Thu, Sat and Sun are free.
  expect(week.summary).toBe('Free days left: Wed, Thu, Sat and Sun');
  expect(week.days[2]).toMatchObject({ isToday: true, free: true, routine: 'No routine' });
  expect(week.days[0]).toMatchObject({ past: true, routine: 'Routine · 0 of 2 done' });
  expect(week.days[0].status).toBeUndefined();
  expect(week.days[3]).toMatchObject({ routine: 'Item H' });
  expect(buildWeek(s, wednesday, 1).summary).toBe('Free days: Mon, Tue, Wed, Thu, Sat and Sun');
});

test('the day sheet builds one date', () => {
  const day = buildDay(state(), wednesday, '2026-11-05');
  expect(day).toMatchObject({ name: 'Thursday', backupTags: ['Item E backup'], free: true });
  expect(day.rows.map((r) => r.title)).toEqual(['Item H']);
});

test('the month shows plans and birthdays but no routine, Monday-first rows, and the next free weekend', () => {
  const s = state();
  s.plans = {
    p1: { id: 'p1', title: 'Plan 1', date: '2026-11-07', when: { kind: 'block', block: 'afternoon' }, kind: 'lunch', note: '', addToCalendar: false, createdAt: 'x' },
    p2: { id: 'p2', title: 'Haircut', date: '2026-11-10', when: { kind: 'at', time: 600 }, kind: 'other', note: '', addToCalendar: false, createdAt: 'x' },
  };
  s.calendar = {
    ...s.calendar,
    calendars: [{ id: 'cal-a', title: 'Cal A', color: '#000', isBirthdays: false }],
    events: [
      { key: 'e1', eventId: 'e1', calendarId: 'cal-a', title: 'Dentist', start: localISO(2026, 11, 11, 9), end: localISO(2026, 11, 11, 10), allDay: false, date: '2026-11-11' },
      { key: 'b1', eventId: 'b1', calendarId: 'cal-a', title: "Person A's Birthday", start: localISO(2026, 11, 12), end: localISO(2026, 11, 13), allDay: true, date: '2026-11-12' },
    ],
  };
  const month = buildMonth(s, wednesday, 0);
  expect(month).toMatchObject({ title: 'November', year: 2026, offset: 0 });
  expect(month.weeks).toHaveLength(6);
  expect(month.weeks[0][0]).toMatchObject({ date: '2026-10-26', inMonth: false });
  expect(month.weeks[5][6]).toMatchObject({ date: '2026-12-06', inMonth: false });
  const byDate = Object.fromEntries(month.weeks.flat().map((d) => [d.date, d]));
  expect(byDate['2026-11-02'].kinds).toEqual([]); // routine only: not a plan
  expect(byDate['2026-11-06'].kinds).toEqual([]); // the standing Friday plan is part of the routine
  expect(byDate['2026-11-07'].kinds).toEqual(['hangout']); // a lunch shows as a hangout
  expect(byDate['2026-11-10'].kinds).toEqual(['other']); // an "other" plan, in blue
  expect(byDate['2026-11-11'].kinds).toEqual(['other']); // a kept iPhone event, in blue
  expect(byDate['2026-11-12'].kinds).toEqual(['birthday']); // "birthday" in the name
  expect(byDate['2026-11-04']).toMatchObject({ isToday: true });
  expect(month.planCount).toBe(4);
  expect(month.nextFreeWeekend).toBe('Nov 14 – 15');
  expect(nextFreeWeekend(s, '2026-11-08')).toBe('Nov 14 – 15');
  expect(buildMonth(s, wednesday, -3).offset).toBe(0);
  expect(buildMonth(s, wednesday, 1)).toMatchObject({ title: 'December', weeks: expect.any(Array) });
});

test('a plan over several days shows on each of them', () => {
  const s = state();
  s.plans = {
    trip: { id: 'trip', title: 'Lake trip', date: '2026-11-07', endDate: '2026-11-09', when: { kind: 'block', block: 'evening' }, kind: 'other', note: '', addToCalendar: false, createdAt: 'x' },
  };
  const sat = buildWeek(s, wednesday, 0).days[5];
  expect(sat.cards).toEqual([expect.objectContaining({ title: 'Lake trip', time: 'Evening · 3 days', planId: 'trip' })]);
  expect(buildWeek(s, wednesday, 0).days[6].cards).toEqual([expect.objectContaining({ title: 'Lake trip', time: 'Day 2 of 3' })]);
  expect(buildWeek(s, wednesday, 1).days[0].cards).toEqual([expect.objectContaining({ title: 'Lake trip', time: 'Day 3 of 3' })]);
  expect(buildWeek(s, wednesday, 1).days[1].free).toBe(true);
  const byDate = Object.fromEntries(buildMonth(s, wednesday, 0).weeks.flat().map((d) => [d.date, d]));
  expect(['2026-11-07', '2026-11-08', '2026-11-09'].map((d) => byDate[d].kinds)).toEqual([['other'], ['other'], ['other']]);
});

test('a standing plan moved for one week shows on its new day only, that week', () => {
  const s = moveStandingPlan(state(), '2026-11-06', 'fr', '2026-11-08', '2026-11-04', wednesday);
  const week = buildWeek(s, wednesday, 0);
  const fri = week.days[4];
  const sun = week.days[6];
  expect(fri.cards).toEqual([]);
  expect(fri.free).toBe(true);
  expect(sun.cards).toEqual([
    expect.objectContaining({ title: 'Recurring F', kind: 'hangout', source: 'routine', standing: { planId: 'fr', from: '2026-11-06', moved: true } }),
  ]);
  // Next week is untouched.
  expect(buildWeek(s, wednesday, 1).days[4].cards).toEqual([
    expect.objectContaining({ title: 'Recurring F', standing: { planId: 'fr', from: '2026-11-13', moved: false } }),
  ]);
});
