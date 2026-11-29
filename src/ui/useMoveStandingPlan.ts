// Tap a standing plan (one from the routine) on Week to put it on another day, for that week only.
import { Alert } from 'react-native';

import { useAppState, useStore } from '../data/StoreContext';
import { moveStandingPlan, standingPlanTargets } from '../domain/plans';
import type { WeekCard } from '../domain/week';
import { toISODate } from '../lib/dates';
import { shortDate, weekdayName, weekdayShort } from '../lib/format';

export const MOVE_HINT = 'Moves it to another day, this week only';

/** Returns what tapping the card should do, or undefined when it can't move (not a standing plan, or already past). */
export function useMoveStandingPlan(): (card: WeekCard) => (() => void) | undefined {
  const s = useAppState();
  const store = useStore();
  return (card) => {
    const standing = card.standing;
    if (!standing) return undefined;
    const today = toISODate(new Date());
    const targets = standingPlanTargets(s, standing.from, standing.planId, today);
    if (targets.length === 0) return undefined;
    return () => {
      const move = (to: string) =>
        store.update((st) => moveStandingPlan(st, standing.from, standing.planId, to, toISODate(new Date()), new Date()));
      Alert.alert(
        `Move ${card.title}`,
        `Just this week. It stays on ${weekdayName(standing.from)} in your routine.`,
        [
          ...targets.map((d) => ({
            text: d === standing.from ? `Back to ${weekdayShort(d)} (usual day)` : `${weekdayShort(d)}, ${shortDate(d)}`,
            onPress: () => move(d),
          })),
          { text: 'Cancel', style: 'cancel' as const },
        ],
      );
    };
  };
}
