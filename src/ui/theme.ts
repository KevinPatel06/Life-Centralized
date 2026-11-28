// Theme tokens: the Bento look (light grey ground, white rounded tiles, one orange accent), with a dark version.
import type { BlockId, PlanKind, Settings, Tag } from '../domain/types';

type CatKey = 'trade' | 'love' | 'free' | 'wind' | 'work' | 'warm';
/** Soft tile colors: plan kinds on Week, plus the Wind down tile on Today. */
export type TintKey = 'food' | 'hangout' | 'birthday' | 'other' | 'lilac';
export interface Tint { bg: string; ink: string; dot: string }

export interface Theme {
  dark: boolean;
  /** Page ground and text on it. */
  bg: string;
  onBg: string;
  onBgMuted: string;
  bgLine: string;
  doneLine: string;
  doneCheck: string;
  /** Tiles. */
  card: string;
  ink: string;
  muted: string;
  line: string;
  nowBg: string;
  nowRing: string;
  nowKicker: string;
  icBg: string;
  taskBg: string;
  fieldBg: string;
  /** The dark tile (buddy, Notes shelf) and text on it. */
  strong: string;
  strongInk: string;
  strongMuted: string;
  bubbleBg: string;
  bubbleInk: string;
  cat: Record<CatKey, string>;
  tint: Record<TintKey, Tint>;
  /** "Free · nothing planned" on Week. */
  freeInk: string;
  /** The "To sort" box on Priorities. */
  sortBg: string;
  sortLine: string;
  sortInk: string;
  chipNowBg: string;
  chipNowInk: string;
  chipSomeBg: string;
  chipSomeInk: string;
  chipRtBg: string;
  chipRtInk: string;
  pillBg: string;
  pillInk: string;
  pillMuted: string;
  miniTrack: string;
  tick: string;
  tickOn: string;
  tickMark: string;
  tabBg: string;
  tabInk: string;
  tabOn: string;
  fabBg: string;
  fabInk: string;
  /** Rings, selected states and the Now chip on Bento tiles. */
  accent: string;
  /** Text on accent fills. */
  ringInk: string;
  /** Text in the accent color on a white tile (readable at small sizes). */
  accentText: string;
  /** The amber "Now" urgency chip and the Check in pill. */
  nowChip: string;
  nowChipInk: string;
}

const ACCENT = '#FF8A4C';
const ACCENT_INK = '#1F1300';

export const LIGHT: Theme = {
  dark: false,
  bg: '#E9EBEE',
  onBg: '#16181C',
  onBgMuted: '#5B616B',
  bgLine: '#D5D9DF',
  doneLine: '#C3C8CF',
  doneCheck: '#2F7A50',
  card: '#FFFFFF',
  ink: '#16181C',
  muted: '#5B616B',
  line: '#EEF0F3',
  nowBg: '#FFFFFF',
  nowRing: ACCENT,
  nowKicker: '#B4410F',
  icBg: '#F1F3F5',
  taskBg: '#FFFFFF',
  fieldBg: '#EEF0F3',
  strong: '#16181C',
  strongInk: '#FFFFFF',
  strongMuted: '#C3C7CE',
  bubbleBg: '#16181C',
  bubbleInk: '#FFFFFF',
  cat: { trade: '#2F5FCF', love: '#B92E64', free: '#2F7A50', wind: '#6248C2', work: '#66707C', warm: '#A86400' },
  tint: {
    food: { bg: '#FDE7C8', ink: '#6B3A00', dot: '#D97706' },
    hangout: { bg: '#D6F0E0', ink: '#14532D', dot: '#15803D' },
    birthday: { bg: '#FCE4EE', ink: '#5E1031', dot: '#BE185D' },
    other: { bg: '#DCE6FE', ink: '#1E3A8A', dot: '#1E3A8A' },
    lilac: { bg: '#DCD8F5', ink: '#251C66', dot: '#6248C2' },
  },
  freeInk: '#15803D',
  sortBg: '#FFF4EC',
  sortLine: '#FFD2B8',
  sortInk: '#8A300A',
  chipNowBg: '#F2B04A',
  chipNowInk: '#2A1C00',
  chipSomeBg: '#EEF0F3',
  chipSomeInk: '#4A5059',
  chipRtBg: '#EEF0F3',
  chipRtInk: '#4A5059',
  pillBg: '#FFFFFF',
  pillInk: '#16181C',
  pillMuted: '#5B616B',
  miniTrack: '#EEF0F3',
  tick: '#A9AFB8',
  tickOn: '#16181C',
  tickMark: '#FFFFFF',
  tabBg: '#E9EBEE',
  tabInk: '#5B616B',
  tabOn: '#16181C',
  fabBg: '#16181C',
  fabInk: '#FFFFFF',
  accent: ACCENT,
  ringInk: ACCENT_INK,
  accentText: '#B4410F',
  nowChip: '#F2B04A',
  nowChipInk: '#2A1C00',
};

export const DARK: Theme = {
  dark: true,
  bg: '#111214',
  onBg: '#F2F3F5',
  onBgMuted: '#A3A8B0',
  bgLine: '#2A2D33',
  doneLine: '#3A3E45',
  doneCheck: '#7FD9A8',
  card: '#1C1E22',
  ink: '#F2F3F5',
  muted: '#A3A8B0',
  line: '#2A2D33',
  nowBg: '#1C1E22',
  nowRing: ACCENT,
  nowKicker: '#FFB48A',
  icBg: '#26292E',
  taskBg: '#1C1E22',
  fieldBg: '#26292E',
  strong: '#2A2D33',
  strongInk: '#FFFFFF',
  strongMuted: '#C3C7CE',
  bubbleBg: '#F2F3F5',
  bubbleInk: '#16181C',
  cat: { trade: '#8FB0FF', love: '#FF9CBF', free: '#7FD9A8', wind: '#C7B2FF', work: '#B9BEC6', warm: '#F2B866' },
  tint: {
    food: { bg: '#3A2A12', ink: '#F2C27A', dot: '#F2B866' },
    hangout: { bg: '#15301F', ink: '#8FE0B0', dot: '#7FD9A8' },
    birthday: { bg: '#3A1726', ink: '#FF9CBF', dot: '#FF9CBF' },
    other: { bg: '#18264A', ink: '#A9C1FF', dot: '#8FB0FF' },
    lilac: { bg: '#241F45', ink: '#C7B2FF', dot: '#C7B2FF' },
  },
  freeInk: '#7FD9A8',
  sortBg: '#2A1D14',
  sortLine: '#5A3520',
  sortInk: '#FFB48A',
  chipNowBg: '#F2B04A',
  chipNowInk: '#2A1C00',
  chipSomeBg: '#2A2D33',
  chipSomeInk: '#C3C7CE',
  chipRtBg: '#2A2D33',
  chipRtInk: '#C3C7CE',
  pillBg: '#1C1E22',
  pillInk: '#F2F3F5',
  pillMuted: '#A3A8B0',
  miniTrack: '#2A2D33',
  tick: '#6B717B',
  tickOn: '#F2F3F5',
  tickMark: '#111214',
  tabBg: '#111214',
  tabInk: '#A3A8B0',
  tabOn: '#FFFFFF',
  fabBg: ACCENT,
  fabInk: ACCENT_INK,
  accent: ACCENT,
  ringInk: ACCENT_INK,
  accentText: '#FFB48A',
  nowChip: '#F2B04A',
  nowChipInk: '#2A1C00',
};

/** Light, unless "Dark look in Dark Mode" is on and the iPhone is in Dark Mode. */
export function resolveTheme(settings: Settings, scheme: string | null | undefined): Theme {
  return settings.charcoalInDark && scheme === 'dark' ? DARK : LIGHT;
}

export const TAG_COLOR: Record<Tag, CatKey> = { trading: 'trade', health: 'love', projects: 'wind', life: 'free' };
export const BLOCK_COLOR: Record<BlockId, CatKey> = { morning: 'free', afternoon: 'work', evening: 'trade', winddown: 'wind' };
export const PLAN_COLOR: Record<PlanKind, CatKey> = { lunch: 'warm', dinner: 'warm', hangout: 'free', other: 'trade' };

/** The soft tint for a plan card: food, hangout, birthday or anything else. */
export function planTint(kind: PlanKind | 'event' | 'birthday', t: Theme): Tint {
  if (kind === 'lunch' || kind === 'dinner') return t.tint.food;
  if (kind === 'hangout') return t.tint.hangout;
  if (kind === 'birthday') return t.tint.birthday;
  return t.tint.other;
}
