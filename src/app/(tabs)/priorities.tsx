// Priorities and notes in one place: drop thoughts in, sort them into tasks or notes, and work the Now / Soon lists.
// Someday, Notes and Done sit on shelves at the bottom.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useAppState, useStore } from '../../data/StoreContext';
import { addNote, attachedNotes, deleteNote, inboxNotes, keepNote, noteToTask, savedNotes, undoNoteToTask } from '../../domain/notes';
import { type PriorityRow, buildPriorities, reorderTask, toggleTaskDone } from '../../domain/tasks';
import { toISODate } from '../../lib/dates';
import { font } from '../../ui/fonts';
import { Icon } from '../../ui/Icon';
import { Screen, Tick, Tile } from '../../ui/kit';
import { TAG_COLOR } from '../../ui/theme';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';
import { useNow } from '../../ui/useNow';

type Shelf = 'someday' | 'done' | null;

export default function PrioritiesScreen() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const now = useNow(60_000);
  const today = toISODate(now);
  const [text, setText] = useState('');
  const [shelf, setShelf] = useState<Shelf>(null);
  const [made, setMade] = useState<string | null>(null); // note just turned into a task
  const [ordering, setOrdering] = useState<'now' | 'soon' | null>(null); // the list being reordered
  const v = useMemo(() => buildPriorities(s, today, 'all'), [s, today]);
  const inbox = useMemo(() => inboxNotes(s), [s]);
  const noteCount = useMemo(() => savedNotes(s).length + attachedNotes(s, today).length, [s, today]);
  const section = (id: 'now' | 'soon' | 'someday') => v.sections.find((x) => x.id === id);
  const someday = section('someday')?.rows ?? [];
  const tick = (id: string) => store.update((st) => toggleTaskDone(st, id, new Date()));

  useEffect(() => {
    if (!made) return;
    const id = setTimeout(() => setMade(null), 6000);
    return () => clearTimeout(id);
  }, [made]);

  function capture() {
    if (!text.trim()) return;
    store.update((st) => addNote(st, text, new Date()).state);
    setText('');
  }

  function more(noteId: string, body: string) {
    Alert.alert(body.split('\n')[0], undefined, [
      { text: 'Make it a plan', onPress: () => router.push({ pathname: '/plan', params: { title: body.split('\n')[0].trim(), fromNoteId: noteId } }) },
      { text: 'Delete', style: 'destructive', onPress: () => store.update((st) => deleteNote(st, noteId)) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <Screen>
      <View style={styles.title}>
        <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
          Priorities
        </Txt>
        <Txt size={14} color={t.onBgMuted}>
          {v.open} {v.open === 1 ? 'task' : 'tasks'}
          {inbox.length ? ` · ${inbox.length} to sort` : ''}
        </Txt>
      </View>

      <View style={[styles.add, { backgroundColor: t.card }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Add a task or a thought…"
          placeholderTextColor={t.muted}
          selectionColor={t.accent}
          returnKeyType="done"
          onSubmitEditing={capture}
          accessibilityLabel="New task or thought"
          style={[styles.input, { color: t.ink, fontFamily: font('body', 400) }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={capture} style={[styles.addBtn, { backgroundColor: t.fabBg }]}>
          <Icon name="plus" size={20} color={t.fabInk} strokeWidth={2.5} />
        </Pressable>
      </View>

      {made ? (
        <View style={[styles.toast, { backgroundColor: t.card }]}>
          <Icon name="check" size={18} color={t.doneCheck} strokeWidth={3} />
          <Txt size={13.5} color={t.muted} style={{ flex: 1 }}>
            Now a task in Soon
          </Txt>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              store.update((st) => undoNoteToTask(st, made));
              setMade(null);
            }}
            style={styles.undo}
          >
            <Txt size={14} weight={700} color={t.ink}>
              Undo
            </Txt>
          </Pressable>
        </View>
      ) : null}

      {inbox.length ? (
        <View style={[styles.sort, { backgroundColor: t.sortBg, borderColor: t.sortLine }]}>
          <View style={styles.sortHead}>
            <Txt size={13} weight={700} color={t.sortInk}>
              To sort
            </Txt>
            <Txt size={12} color={t.sortInk}>
              new thoughts land here
            </Txt>
          </View>
          {inbox.map((n, i) => (
            <Pressable
              key={n.id}
              onLongPress={() => more(n.id, n.text)}
              accessibilityHint="Long press for more: make it a plan, or delete"
              style={[styles.sortRow, i > 0 && { borderTopWidth: 1, borderTopColor: t.sortLine }]}
            >
              <Txt size={15} color={t.ink} numberOfLines={3} style={{ flex: 1 }}>
                {n.text}
              </Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Make a task: ${n.text}`}
                hitSlop={6}
                onPress={() => {
                  store.update((st) => noteToTask(st, n.id, new Date()).state);
                  setMade(n.id);
                }}
                style={[styles.sortBtn, { backgroundColor: t.fabBg }]}
              >
                <Txt size={12.5} weight={700} color={t.fabInk}>
                  Task
                </Txt>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Keep as a note: ${n.text}`}
                hitSlop={6}
                onPress={() => store.update((st) => keepNote(st, n.id))}
                style={[styles.sortBtn, { backgroundColor: t.card }]}
              >
                <Txt size={12.5} weight={700} color={t.ink}>
                  Note
                </Txt>
              </Pressable>
            </Pressable>
          ))}
        </View>
      ) : null}

      {(['now', 'soon'] as const).map((id) => {
        const sec = section(id);
        if (!sec) return null;
        const reordering = ordering === id && sec.rows.length > 1;
        const ids = sec.rows.map((r) => r.id);
        return (
          <Tile key={id} style={{ paddingTop: 12, paddingBottom: 4 }}>
            <View style={styles.secHead}>
              <View style={[styles.secChip, { backgroundColor: id === 'now' ? t.accent : t.chipSomeBg }]}>
                <Txt size={12} weight={700} color={id === 'now' ? t.ringInk : t.chipSomeInk}>
                  {sec.name}
                </Txt>
              </View>
              <Txt size={13} color={t.muted} style={{ flex: 1 }} numberOfLines={1}>
                {reordering ? 'Top comes first' : sec.hint}
              </Txt>
              {sec.rows.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={reordering ? `Done reordering ${sec.name}` : `Reorder ${sec.name}`}
                  hitSlop={6}
                  onPress={() => setOrdering(reordering ? null : id)}
                  style={[styles.orderBtn, reordering && { backgroundColor: t.fabBg }]}
                >
                  <Txt size={13} weight={700} color={reordering ? t.fabInk : t.muted}>
                    {reordering ? 'Done' : 'Reorder'}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
            {reordering ? (
              <OrderRows rows={sec.rows} onMove={(taskId, dir) => store.update((st) => reorderTask(st, ids, taskId, dir))} />
            ) : (
              <Rows rows={sec.rows} onTick={tick} />
            )}
          </Tile>
        );
      })}

      {v.open === 0 && inbox.length === 0 ? (
        <Txt size={14} color={t.onBgMuted} style={{ textAlign: 'center', paddingVertical: 12 }}>
          Nothing here yet. Type above to add a task or a thought.
        </Txt>
      ) : null}

      <View style={styles.shelves}>
        <ShelfButton label="Someday" count={someday.length} on={shelf === 'someday'} onPress={() => setShelf(shelf === 'someday' ? null : 'someday')} />
        <ShelfButton label="Notes" count={noteCount} dark onPress={() => router.push('/notes')} />
        <ShelfButton label="Done" count={v.done.length} dashed on={shelf === 'done'} onPress={() => setShelf(shelf === 'done' ? null : 'done')} />
      </View>

      {shelf === 'someday' && someday.length ? (
        <Tile style={{ paddingVertical: 4 }}>
          <Rows rows={someday} onTick={tick} />
        </Tile>
      ) : null}
      {shelf === 'done' && v.done.length ? (
        <Tile style={{ paddingVertical: 4 }}>
          <Rows rows={v.done} onTick={tick} />
        </Tile>
      ) : null}
    </Screen>
  );
}

function Rows({ rows, onTick }: { rows: PriorityRow[]; onTick: (id: string) => void }) {
  const t = useTheme();
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.id} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: t.line }]}>
          <Tick checked={r.done} onPress={() => onTick(r.id)} label={`${r.done ? 'Not done' : 'Mark done'}: ${r.title}`} />
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens the task"
            onPress={() => router.push({ pathname: '/task/[id]', params: { id: r.id } })}
            style={styles.rowBody}
          >
            <View style={{ flex: 1 }}>
              <Txt size={16} weight={500} color={r.done ? t.muted : t.ink} style={r.done ? { textDecorationLine: 'line-through' } : undefined}>
                {r.title}
              </Txt>
              {r.detail ? (
                <Txt size={12.5} weight={r.detail.alert ? 600 : 400} color={r.detail.alert ? t.accentText : t.muted}>
                  {r.detail.text}
                </Txt>
              ) : null}
            </View>
            {r.hasNote ? (
              <View accessible accessibilityLabel="Has a note">
                <Icon name="note" size={16} color={t.tick} />
              </View>
            ) : null}
            <View accessible accessibilityLabel={r.tagName} style={[styles.tagDot, { backgroundColor: t.cat[TAG_COLOR[r.tag]] }]} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

/** Reorder mode: each task numbered, with up and down arrows. */
function OrderRows({ rows, onMove }: { rows: PriorityRow[]; onMove: (id: string, dir: -1 | 1) => void }) {
  const t = useTheme();
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.id} style={[styles.orderRow, i > 0 && { borderTopWidth: 1, borderTopColor: t.line }]}>
          <View style={[styles.rank, { backgroundColor: i === 0 ? t.accent : t.fieldBg }]}>
            <Txt size={13} weight={700} color={i === 0 ? t.ringInk : t.ink}>
              {i + 1}
            </Txt>
          </View>
          <Txt size={16} weight={500} color={t.ink} numberOfLines={2} style={{ flex: 1 }}>
            {r.title}
          </Txt>
          {([-1, 1] as const).map((dir) => {
            const off = dir === -1 ? i === 0 : i === rows.length - 1;
            return (
              <Pressable
                key={dir}
                accessibilityRole="button"
                accessibilityLabel={`${dir === -1 ? 'Move up' : 'Move down'}: ${r.title}`}
                accessibilityState={{ disabled: off }}
                disabled={off}
                hitSlop={4}
                onPress={() => onMove(r.id, dir)}
                style={({ pressed }) => [styles.arrow, { backgroundColor: t.fieldBg, opacity: off ? 0.35 : pressed ? 0.6 : 1 }]}
              >
                <Icon name={dir === -1 ? 'up' : 'down'} size={18} color={t.ink} strokeWidth={2.4} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function ShelfButton({ label, count, onPress, on = false, dark = false, dashed = false }: {
  label: string;
  count: number;
  onPress: () => void;
  on?: boolean;
  dark?: boolean;
  dashed?: boolean;
}) {
  const t = useTheme();
  const ink = dark ? t.strongInk : dashed ? t.muted : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={dark ? undefined : { expanded: on }}
      accessibilityLabel={`${label}, ${count}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.shelf,
        dark ? { backgroundColor: t.strong } : dashed ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.tick } : { backgroundColor: t.card },
        on && { borderWidth: 2, borderStyle: 'solid', borderColor: t.ink },
        { opacity: pressed ? 0.75 : 1 },
      ]}
    >
      <Txt size={14} weight={dark ? 700 : 600} color={ink}>
        {label}
      </Txt>
      <Txt size={14} color={dark ? t.strongMuted : t.muted}>
        {count}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, paddingVertical: 4, paddingRight: 4, paddingLeft: 14 },
  input: { flex: 1, minHeight: 44, fontSize: 15 },
  addBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, paddingLeft: 12, paddingRight: 4 },
  undo: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  sort: { borderRadius: 22, borderWidth: 1.5, paddingTop: 10, paddingBottom: 2, paddingLeft: 16, paddingRight: 12 },
  sortHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingVertical: 6 },
  sortBtn: { minHeight: 34, paddingHorizontal: 12, borderRadius: 99, justifyContent: 'center' },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 2 },
  orderBtn: { minHeight: 32, paddingHorizontal: 11, borderRadius: 99, justifyContent: 'center' },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingVertical: 6 },
  rank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  secChip: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -10 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6 },
  tagDot: { width: 9, height: 9, borderRadius: 5 },
  shelves: { flexDirection: 'row', gap: 8 },
  shelf: { flex: 1, minHeight: 48, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
