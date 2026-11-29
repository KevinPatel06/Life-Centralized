import { emptyState } from './template';
import {
  QUICK_PICKS,
  canSavePlan,
  moveStandingPlan,
  standingPlanDate,
  standingPlanTargets, deletePlan, draftFromPlan, newDraft, pickQuick,
  savePlan,
  typeTitle,
} from './plans';

const today = '2026-11-04'; // Wednesday; this week starts Nov 2
const now = new Date(2026, 10, 4, 12, 0);
const dinner = QUICK_PICKS.find((p) => p.title === 'Dinner')!;

test('quick picks set the title, kind and a suggested time', () => {
  expect(QUICK_PICKS.map((p) => [p.title, p.kind, p.when])).toEqual([
    ['Lunch', 'lunch', { kind: 'block', block: 'afternoon' }],
    ['Dinner', 'dinner', { kind: 'block', block: 'evening' }],
    ['Hangout', 'hangout', { kind: 'block', block: 'evening' }],
  ]);
  const d = pickQuick(newDraft(today), dinner);
  expect(d).toMatchObject({ title: 'Dinner', kind: 'dinner', when: { kind: 'block', block: 'evening' }, addToCalendar: true });
});

test('typing a custom title clears the pick but keeps the time', () => {
  const d = typeTitle(pickQuick(newDraft(today), dinner), 'Dinner at home');
  expect(d).toMatchObject({ title: 'Dinner at home', kind: 'other', when: { kind: 'block', block: 'evening' } });
  expect(typeTitle(pickQuick(newDraft(today), dinner), 'Dinner').kind).toBe('dinner');
});

test('a plan needs a title, a time and a day inside the window', () => {
  const ok = { ...newDraft(today, 'Plan'), when: { kind: 'at' as const, time: 20 * 60 } };
  expect(canSavePlan(ok, today)).toBe(true);
  expect(canSavePlan({ ...ok, title: '   ' }, today)).toBe(false);
  expect(canSavePlan({ ...ok, when: null }, today)).toBe(false);
  expect(canSavePlan({ ...ok, date: '2027-01-04' }, today)).toBe(false); // 63 days after Monday Nov 2
  expect(canSavePlan({ ...ok, date: '2027-01-03' }, today)).toBe(true);
  expect(canSavePlan({ ...ok, date: '2026-11-01' }, today)).toBe(false);
  expect(canSavePlan({ ...ok, when: { kind: 'range', start: 20 * 60, end: 20 * 60 } }, today)).toBe(false);
  expect(canSavePlan({ ...ok, when: { kind: 'range', start: 20 * 60, end: 23 * 60 } }, today)).toBe(true);
});

test('saving creates a plan, and editing keeps its identity and calendar event', () => {
  const draft = { ...pickQuick(newDraft('2026-11-05'), dinner), note: 'Bring something' };
  const { state, id } = savePlan(emptyState(), draft, now);
  const created = state.plans[id];
  expect(created).toMatchObject({ id, title: 'Dinner', date: '2026-11-05', kind: 'dinner', note: 'Bring something', addToCalendar: true, createdAt: now.toISOString(), noteUpdatedAt: now.toISOString() });
  const linked = { ...state, plans: { [id]: { ...created, calendarEventId: 'ev-1' } } };
  const later = new Date(2026, 10, 4, 13, 0);
  const edited = savePlan(linked, { ...draftFromPlan(linked.plans[id]), title: 'Dinner out' }, later, id);
  expect(edited.id).toBe(id);
  expect(edited.state.plans[id]).toMatchObject({ title: 'Dinner out', createdAt: now.toISOString(), calendarEventId: 'ev-1', noteUpdatedAt: now.toISOString() });
});

test('a plan made from a note marks the note', () => {
  const s = emptyState();
  s.notes = { n1: { id: 'n1', text: 'Note text', createdAt: 'x' } };
  const { state, id } = savePlan(s, { ...newDraft(today, 'Note text'), when: { kind: 'at', time: 600 }, fromNoteId: 'n1' }, now);
  expect(state.notes.n1.turnedInto).toEqual({ kind: 'plan', id });
  expect(state.plans[id].fromNoteId).toBe('n1');
});

test('deletePlan removes it', () => {
  const { state, id } = savePlan(emptyState(), { ...newDraft(today, 'Plan'), when: { kind: 'at', time: 600 } }, now);
  expect(deletePlan(state, id).plans[id]).toBeUndefined();
});

describe('moving a standing plan for one week', () => {
  const FRI = '2026-11-06';
  const withStanding = () => {
    const s = emptyState();
    s.template.days[4].plans = [{ id: 'sp', title: 'Standing', when: { kind: 'block', block: 'evening' }, kind: 'hangout' }];
    return s;
  };

  test('it can go to any other day left in its week, not a past day', () => {
    expect(standingPlanTargets(withStanding(), FRI, 'sp', today)).toEqual(['2026-11-04', '2026-11-05', '2026-11-07', '2026-11-08']);
  });

  test('moving it, moving it again, and moving it back', () => {
    let s = moveStandingPlan(withStanding(), FRI, 'sp', '2026-11-05', today, now);
    expect(standingPlanDate(s, FRI, 'sp')).toBe('2026-11-05');
    expect(Object.values(s.planMoves)).toHaveLength(1);
    s = moveStandingPlan(s, FRI, 'sp', '2026-11-08', today, now);
    expect(standingPlanDate(s, FRI, 'sp')).toBe('2026-11-08');
    expect(Object.values(s.planMoves)).toHaveLength(1);
    expect(standingPlanTargets(s, FRI, 'sp', today)).toContain(FRI);
    s = moveStandingPlan(s, FRI, 'sp', FRI, today, now);
    expect(s.planMoves).toEqual({});
  });

  test('refused for another week, a past day, an unknown plan, or once it has happened', () => {
    const s = withStanding();
    expect(moveStandingPlan(s, FRI, 'sp', '2026-11-10', today, now)).toBe(s);
    expect(moveStandingPlan(s, FRI, 'sp', '2026-11-03', today, now)).toBe(s);
    expect(moveStandingPlan(s, FRI, 'nope', '2026-11-05', today, now)).toBe(s);
    expect(standingPlanTargets(s, FRI, 'sp', '2026-11-07')).toEqual([]);
  });
});
