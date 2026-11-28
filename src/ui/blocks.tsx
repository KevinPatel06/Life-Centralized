// Today's Bento tiles: the current block in full, then small tiles for what's coming, the heads-up,
// earlier and later blocks, and the buddy with End my day.
import { Pressable, StyleSheet, View } from 'react-native';

import type { TodayBlock, TodayLine, TodayRow } from '../domain/today';
import { Buddy } from './Buddy';
import { Icon } from './Icon';
import { Tick, Tile } from './kit';
import { useTheme } from './ThemeContext';
import { Txt } from './Txt';

/** The big tile: the current block (or, before the day starts, the first one) with its ticks. */
export function NowTile({ block, kicker, canTick, onTick }: { block: TodayBlock; kicker: string; canTick: boolean; onTick: (key: string) => void }) {
  const t = useTheme();
  return (
    <Tile style={{ paddingTop: 14, paddingBottom: 6 }}>
      <View style={styles.nowHead}>
        <View style={[styles.kicker, { backgroundColor: t.accent }]}>
          <Txt size={12} weight={700} color={t.ringInk}>
            {kicker}
          </Txt>
        </View>
        <Txt size={20} weight={700} color={t.ink} style={{ flex: 1 }}>
          {block.name}
        </Txt>
        <Txt size={13} color={t.muted}>
          {block.range}
        </Txt>
      </View>
      {block.rows.length === 0 ? (
        <Txt size={14} color={t.muted} style={{ paddingVertical: 12 }}>
          {block.summary === '0 things' ? 'Nothing to tick. Your call.' : block.summary}
        </Txt>
      ) : (
        block.rows.map((row, i) => <RowLine key={row.key} row={row} first={i === 0} canTick={canTick} onTick={onTick} />)
      )}
    </Tile>
  );
}

function RowLine({ row, first, canTick, onTick }: { row: TodayRow; first: boolean; canTick: boolean; onTick: (key: string) => void }) {
  const t = useTheme();
  const chip =
    row.chip === 'now'
      ? { label: 'Now', bg: t.chipNowBg, ink: t.chipNowInk }
      : row.chip === 'routine'
        ? { label: 'Routine', bg: t.chipRtBg, ink: t.chipRtInk }
        : { label: row.chip === 'soon' ? 'Soon' : 'Someday', bg: t.chipSomeBg, ink: t.chipSomeInk };
  return (
    <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: t.line }]}>
      <Tick checked={row.done} onPress={() => onTick(row.key)} label={`Mark done: ${row.title}`} disabled={!canTick} />
      <View style={{ flex: 1 }}>
        <Txt size={16} weight={row.done ? 500 : 600} color={row.done ? t.muted : t.ink} style={row.done ? { textDecorationLine: 'line-through' } : undefined}>
          {row.title}
        </Txt>
        {row.subtitle ? (
          <Txt size={12.5} color={t.muted}>
            {row.subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.chip, { backgroundColor: chip.bg }]}>
        <Txt size={11} weight={700} color={chip.ink}>
          {chip.label}
        </Txt>
      </View>
    </View>
  );
}

/** Plans and iPhone events in the current block: the next one large. */
export function ComingUpTile({ lines, onLine }: { lines: TodayLine[]; onLine: (l: TodayLine) => void }) {
  const t = useTheme();
  const [next, ...rest] = lines;
  return (
    <Tile style={styles.small}>
      <View style={styles.smallHead}>
        <Icon name="clock" size={15} color={t.muted} />
        <Txt size={12} weight={600} color={t.muted}>
          Coming up
        </Txt>
      </View>
      <Pressable disabled={!next.planId} onPress={() => onLine(next)} accessibilityRole={next.planId ? 'button' : 'text'}>
        <Txt size={24} weight={700} color={t.ink} style={{ letterSpacing: -0.5 }} numberOfLines={1}>
          {next.time.replace(/ (AM|PM)$/, '')}
        </Txt>
        <Txt size={14} weight={600} color={t.ink} numberOfLines={2}>
          {next.title}
        </Txt>
        <Txt size={12} color={t.muted}>
          {next.source === 'iphone' ? 'iPhone calendar' : 'Plan'}
        </Txt>
      </Pressable>
      {rest.map((l) => (
        <Pressable key={l.key} disabled={!l.planId} onPress={() => onLine(l)}>
          <Txt size={12.5} color={t.muted} numberOfLines={1}>
            {l.time} · {l.title}
          </Txt>
        </Pressable>
      ))}
    </Tile>
  );
}

export function HeadsUpTile({ text }: { text: string }) {
  const t = useTheme();
  const tint = t.tint.birthday;
  return (
    <View style={[styles.small, styles.tileBox, { backgroundColor: tint.bg }]} accessible accessibilityLabel={`Heads-up: ${text}`}>
      <View style={styles.smallHead}>
        <Icon name="cake" size={15} color={tint.ink} />
        <Txt size={12} weight={600} color={tint.ink}>
          Heads-up
        </Txt>
      </View>
      <Txt size={14} weight={600} color={tint.ink}>
        {text}
      </Txt>
    </View>
  );
}

export function EarlierTile({ blocks }: { blocks: TodayBlock[] }) {
  const t = useTheme();
  return (
    <Tile style={styles.small}>
      <Txt size={12} weight={600} color={t.muted}>
        Earlier
      </Txt>
      {blocks.map((b) => (
        <View key={b.id} style={styles.earlier} accessible accessibilityLabel={`${b.name}: ${b.mark ?? 'not ticked'}. ${b.summary}`}>
          {b.mark === 'done' ? (
            <Icon name="check" size={16} color={t.doneCheck} strokeWidth={3} />
          ) : (
            <View style={[styles.ring, { borderColor: b.mark === 'partly' ? t.tint.food.dot : t.tick }]} />
          )}
          <Txt size={14} weight={600} color={t.ink} numberOfLines={1} style={{ flex: 1 }}>
            {b.name}
          </Txt>
        </View>
      ))}
    </Tile>
  );
}

export function LaterTile({ blocks }: { blocks: TodayBlock[] }) {
  const t = useTheme();
  const tint = t.tint.lilac;
  const [next, ...rest] = blocks;
  return (
    <View style={[styles.small, styles.tileBox, { backgroundColor: tint.bg }]}>
      <Txt size={12} weight={600} color={tint.ink}>
        Later · {next.range.split('–')[0]}
      </Txt>
      <Txt size={18} weight={700} color={tint.ink}>
        {next.name}
      </Txt>
      <Txt size={12.5} color={tint.ink} numberOfLines={2}>
        {next.summary}
      </Txt>
      {rest.map((b) => (
        <Txt key={b.id} size={12} color={tint.ink} style={{ opacity: 0.8 }}>
          then {b.name} · {b.range.split('–')[0]}
        </Txt>
      ))}
    </View>
  );
}

/** The buddy's one line on the dark tile, with End my day (or the check-in summary) beside it. */
export function BuddyTile({ text, action, onAction }: { text: string; action?: { label: string; muted: boolean }; onAction: () => void }) {
  const t = useTheme();
  return (
    <View style={[styles.buddy, { backgroundColor: t.strong }]}>
      <Buddy size={40} />
      <Txt size={14} color={t.strongInk} style={{ flex: 1, lineHeight: 19 }}>
        {text}
      </Txt>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [
            styles.endBtn,
            { backgroundColor: action.muted ? 'transparent' : t.accent, opacity: pressed ? 0.8 : 1 },
            action.muted && { borderWidth: 1.5, borderColor: t.strongMuted },
          ]}
        >
          {action.muted ? <Icon name="check" size={14} color={t.strongInk} strokeWidth={3} /> : <Icon name="moon" size={14} color={t.ringInk} />}
          <Txt size={13} weight={700} color={action.muted ? t.strongInk : t.ringInk}>
            {action.label}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kicker: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 52, marginLeft: -10 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  small: { flexGrow: 1, flexBasis: '45%', gap: 6 },
  tileBox: { borderRadius: 22, padding: 14 },
  smallHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  earlier: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  ring: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, marginHorizontal: 1 },
  buddy: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 22, paddingVertical: 10, paddingLeft: 12, paddingRight: 10 },
  endBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 16 },
});
