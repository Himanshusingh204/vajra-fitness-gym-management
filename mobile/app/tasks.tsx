import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { PressScale } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { formatDate, formatTime } from '@/lib/format';
import { reminderTime, sortTasks, type RemindIn } from '@/lib/taskList';
import { useTasks } from '@/lib/tasks';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { minTouch, space } from '@/theme';

export default function Tasks() {
  const { status } = useAuth();
  const { colors } = useTheme();
  const { tasks, update } = useTasks();
  const [text, setText] = useState('');
  const [when, setWhen] = useState<RemindIn>('none');
  if (status !== 'signedIn') return <Redirect href="/" />;

  const add = () => {
    const clean = text.trim();
    if (!clean) return;
    update((list) => [...list, { id: `${Date.now()}`, text: clean, done: false, remindAt: reminderTime(when) }]);
    setText('');
    setWhen('none');
  };

  return (
    <Screen title="My tasks" subtitle="Only for you. Kept on this computer, not on the website.">
      <Card>
        <Field label="New task" placeholder="Call the treadmill mechanic" value={text} onChangeText={setText} onSubmitEditing={add} submitBehavior="submit" maxLength={200} />
        <Segmented<RemindIn>
          label="Remind me"
          value={when}
          onChange={setWhen}
          options={[
            { value: 'none', label: 'No reminder' },
            { value: 'hour', label: 'In 1 hour' },
            { value: 'evening', label: '6 pm' },
            { value: 'tomorrow', label: 'Tomorrow 9 am' },
          ]}
        />
        <Button label="Add task" icon="add" onPress={add} disabled={!text.trim()} />
      </Card>
      {tasks.length === 0 ? (
        <EmptyState icon="checkbox-outline" title="Nothing to do yet" body="Add a task and get a Windows reminder when it is due." />
      ) : (
        <View style={styles.list}>
          {sortTasks(tasks).map((t) => (
            <View key={t.id} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <PressScale
                onPress={() => update((list) => list.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                accessibilityRole="checkbox"
                accessibilityLabel={t.text}
                accessibilityState={{ checked: t.done }}
                style={styles.check}
              >
                <Ionicons name={t.done ? 'checkbox' : 'square-outline'} size={24} color={t.done ? colors.success : colors.textMuted} />
                <View style={styles.text}>
                  <Text muted={t.done} style={t.done && styles.done}>
                    {t.text}
                  </Text>
                  {t.remindAt && !t.done ? (
                    <Text variant="small" muted>
                      {t.reminded ? 'Reminded' : 'Reminder'} {formatDate(t.remindAt)}, {formatTime(t.remindAt)}
                    </Text>
                  ) : null}
                </View>
              </PressScale>
              <PressScale
                onPress={() => update((list) => list.filter((x) => x.id !== t.id))}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${t.text}`}
                style={styles.remove}
              >
                <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
              </PressScale>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingLeft: space.lg },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingVertical: space.sm },
  text: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  remove: { width: minTouch + 8, height: minTouch, alignItems: 'center', justifyContent: 'center' },
});
