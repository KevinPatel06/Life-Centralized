// Today (Bento): the current block in full on the big tile, everything else on small tiles around it.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppState, useStore } from '../../data/StoreContext';
import { canTick, toggleEntry } from '../../domain/ticks';
import { buildToday } from '../../domain/today';
import { plural } from '../../lib/format';
import { BuddyTile, ComingUpTile, EarlierTile, HeadsUpTile, LaterTile, NowTile } from '../../ui/blocks';
import { Screen } from '../../ui/kit';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';
import { useNow } from '../../ui/useNow';

export default function TodayScreen() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const now = useNow();
  const v = useMemo(() => buildToday(s, now), [s, now]);
  const tickable = canTick(s, v.date, v.date);

  const current = v.blocks.find((b) => b.state === 'now') ?? (v.phase === 'before' ? v.blocks[0] : undefined);
  const earlier = v.blocks.filter((b) => b.state === 'done');
  const later = v.blocks.filter((b) => b.state === 'later' && b !== current);
  const lines = current?.lines ?? [];
  const openCheckin = () => router.push({ pathname: '/checkin/[date]', params: { date: v.date } });
  const action =
    v.checkin.state === 'pending'
      ? { label: 'End day', muted: false }
      : v.checkin.state === 'done'
        ? { label: 'Checked in', muted: true }
        : undefined;

  return (
    <Screen>
      <View>
        <View style={styles.titleRow}>
          <Txt kind="display" weight={700} size={30} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
            {v.weekday}
          </Txt>
          <Txt size={15} color={t.onBgMuted}>
            {v.dateLabel}
          </Txt>
        </View>
        <Txt size={14} weight={600} color={t.onBgMuted}>
          {v.blocksToGo > 0 ? `${plural(v.blocksToGo, 'block')} to go` : "Day's done"}
        </Txt>
      </View>

      {current ? (
        <NowTile
          block={current}
          kicker={current.state === 'now' ? 'NOW' : 'UP FIRST'}
          canTick={tickable}
          onTick={(key) => store.update((st) => toggleEntry(st, v.date, key, new Date()))}
        />
      ) : null}

      <View style={styles.grid}>
        {lines.length ? <ComingUpTile lines={lines} onLine={(l) => l.planId && router.push({ pathname: '/plan', params: { id: l.planId } })} /> : null}
        {v.headsUp ? <HeadsUpTile text={v.headsUp} /> : null}
        {earlier.length ? <EarlierTile blocks={earlier} /> : null}
        {later.length ? <LaterTile blocks={later} /> : null}
      </View>

      {v.tomorrow ? (
        <Txt size={14} color={t.onBgMuted} style={{ paddingHorizontal: 4 }}>
          {v.tomorrow}
        </Txt>
      ) : null}

      <BuddyTile text={v.buddy} {...(action ? { action } : {})} onAction={openCheckin} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
