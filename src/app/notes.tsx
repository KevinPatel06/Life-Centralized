// Notes, opened from the Notes shelf on Priorities: thoughts kept as notes, and notes on tasks, plans and iPhone events.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useAppState, useStore } from '../data/StoreContext';
import { attachedNotes, deleteNote, editNote, noteToTask, noteWhen, savedNotes, unkeepNote } from '../domain/notes';
import type { Note } from '../domain/types';
import { toISODate } from '../lib/dates';
import { font } from '../ui/fonts';
import { Icon, type IconName } from '../ui/Icon';
import { BackLink, Screen, Segmented, Tile } from '../ui/kit';
import { TAG_COLOR } from '../ui/theme';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import { useNow } from '../ui/useNow';

type Tab = 'saved' | 'attached';

export default function NotesScreen() {
  const t = useTheme();
  const s = useAppState();
  const now = useNow(60_000);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('saved');
  const saved = useMemo(() => savedNotes(s, query), [s, query]);
  const attached = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attachedNotes(s, toISODate(now)).filter((a) => !q || `${a.title} ${a.text}`.toLowerCase().includes(q));
  }, [s, now, query]);
  const total = savedNotes(s).length + attachedNotes(s, toISODate(now)).length;

  return (
    <Screen tabBar={false}>
      <BackLink label="Priorities" onPress={() => router.back()} />
      <View style={styles.title}>
        <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
          Notes
        </Txt>
        <Txt size={14} color={t.onBgMuted}>
          {total} {total === 1 ? 'note' : 'notes'}
        </Txt>
      </View>

      <View style={[styles.search, { backgroundColor: t.card }]}>
        <Icon name="search" size={18} color={t.muted} strokeWidth={2.2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search notes"
          placeholderTextColor={t.muted}
          selectionColor={t.accent}
          accessibilityLabel="Search notes"
          returnKeyType="search"
          style={[styles.searchInput, { color: t.ink, fontFamily: font('body', 400) }]}
        />
      </View>

      <Segmented
        options={[
          { id: 'saved', label: `Saved · ${saved.length}` },
          { id: 'attached', label: `On tasks & plans · ${attached.length}` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'saved' ? (
        <View style={{ gap: 8 }}>
          {saved.length === 0 ? (
            <Txt size={14} color={t.onBgMuted} style={styles.empty}>
              {query ? 'No notes match.' : 'Thoughts you keep as notes show up here. Tap Note in "To sort" on Priorities.'}
            </Txt>
          ) : null}
          {saved.map((n) => (
            <SavedNote key={n.id} note={n} when={noteWhen(n.createdAt, now)} />
          ))}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {attached.length === 0 ? (
            <Txt size={14} color={t.onBgMuted} style={styles.empty}>
              {query ? 'No notes match.' : 'Notes you add to tasks and plans show up here.'}
            </Txt>
          ) : null}
          {attached.map((a) => {
            const look: { icon: IconName; color: string } =
              a.kind === 'task'
                ? { icon: 'flag', color: t.cat[TAG_COLOR[s.tasks[a.id]?.tag ?? 'life']] }
                : a.kind === 'plan'
                  ? { icon: 'cal', color: t.cat.trade }
                  : { icon: 'phone', color: t.cat.work };
            const open =
              a.kind === 'task'
                ? () => router.push({ pathname: '/task/[id]', params: { id: a.id } })
                : a.kind === 'plan'
                  ? () => router.push({ pathname: '/plan', params: { id: a.id } })
                  : () => router.push({ pathname: '/event/[key]', params: { key: a.id } });
            return (
              <Pressable key={a.key} onPress={open} accessibilityRole="button">
                <Tile style={styles.attached}>
                  <View style={[styles.pic, { backgroundColor: t.icBg }]}>
                    <Icon name={look.icon} size={17} color={look.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt size={14.5} weight={600} color={t.ink}>
                      {a.title}
                    </Txt>
                    <Txt size={12} color={t.muted}>
                      {a.sub}
                    </Txt>
                    <Txt size={14} color={t.ink} style={{ marginTop: 6 }}>
                      {a.text}
                    </Txt>
                  </View>
                </Tile>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

/** A kept note. Tap to edit it in place; long press for more. */
function SavedNote({ note, when }: { note: Note; when: string }) {
  const t = useTheme();
  const store = useStore();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);

  function more() {
    Alert.alert(note.text.split('\n')[0], undefined, [
      { text: 'Make it a task', onPress: () => store.update((st) => noteToTask(st, note.id, new Date()).state) },
      { text: 'Back to "To sort"', onPress: () => store.update((st) => unkeepNote(st, note.id)) },
      { text: 'Delete', style: 'destructive', onPress: () => store.update((st) => deleteNote(st, note.id)) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  if (editing) {
    return (
      <Tile style={{ gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          autoFocus
          accessibilityLabel="Note text"
          selectionColor={t.accent}
          style={[styles.editInput, { color: t.ink, fontFamily: font('body', 400) }]}
        />
        <View style={styles.editActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setText(note.text);
              setEditing(false);
            }}
            style={[styles.editBtn, { backgroundColor: t.fieldBg }]}
          >
            <Txt size={14} weight={600} color={t.ink}>
              Cancel
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              store.update((st) => editNote(st, note.id, text));
              setEditing(false);
            }}
            style={[styles.editBtn, { backgroundColor: t.fabBg }]}
          >
            <Txt size={14} weight={700} color={t.fabInk}>
              Save
            </Txt>
          </Pressable>
        </View>
      </Tile>
    );
  }

  return (
    <Pressable accessibilityRole="button" accessibilityHint="Tap to edit, long press for more" onPress={() => setEditing(true)} onLongPress={more}>
      <Tile style={{ gap: 6 }}>
        <Txt size={15} color={t.ink}>
          {note.text}
        </Txt>
        <Txt size={12} color={t.muted}>
          {when}
        </Txt>
      </Tile>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, paddingHorizontal: 14 },
  searchInput: { flex: 1, minHeight: 44, fontSize: 15 },
  empty: { textAlign: 'center', paddingVertical: 16, paddingHorizontal: 12 },
  attached: { flexDirection: 'row', gap: 10 },
  pic: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  editInput: { minHeight: 80, fontSize: 15, textAlignVertical: 'top' },
  editActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  editBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14, justifyContent: 'center' },
});
