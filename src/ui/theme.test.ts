import { emptyState } from '../domain/template';
import type { Settings } from '../domain/types';
import { DARK, LIGHT, planTint, resolveTheme } from './theme';

const base = emptyState().settings;
const with_ = (p: Partial<Settings>): Settings => ({ ...base, ...p });

test('the default is the light Bento look', () => {
  const t = resolveTheme(base, 'light');
  expect(t).toMatchObject({ bg: '#E9EBEE', card: '#FFFFFF', ink: '#16181C', accent: '#FF8A4C', ringInk: '#1F1300', dark: false });
  expect(t.nowChip).toBe('#F2B04A');
});

test('the dark look applies only when the switch is on and the phone is dark', () => {
  expect(resolveTheme(with_({ charcoalInDark: true }), 'dark')).toBe(DARK);
  expect(resolveTheme(with_({ charcoalInDark: true }), 'light')).toBe(LIGHT);
  expect(resolveTheme(with_({ charcoalInDark: false }), 'dark')).toBe(LIGHT);
  expect(resolveTheme(with_({ charcoalInDark: true }), null)).toBe(LIGHT);
});

test('both looks define every token', () => {
  expect(Object.keys(DARK).sort()).toEqual(Object.keys(LIGHT).sort());
});

test('plan tints group food, hangouts, birthdays and the rest', () => {
  expect(planTint('lunch', LIGHT)).toBe(LIGHT.tint.food);
  expect(planTint('dinner', LIGHT)).toBe(LIGHT.tint.food);
  expect(planTint('hangout', LIGHT)).toBe(LIGHT.tint.hangout);
  expect(planTint('birthday', LIGHT)).toBe(LIGHT.tint.birthday);
  expect(planTint('event', LIGHT)).toBe(LIGHT.tint.other);
  expect(planTint('other', DARK)).toBe(DARK.tint.other);
});
