import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteExpense, EXPENSE_CATEGORIES } from '@/api/manage';
import { getExpenses } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { Chips, countBy } from '@/components/Chips';
import { Field } from '@/components/Field';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { categoryName, formatDate, formatMoney } from '@/lib/format';
import { newId, sendOrKeep, useOutbox } from '@/lib/offline';
import { useTheme } from '@/providers/ThemeProvider';

const EMPTY = { id: '', category: 'RENT', description: '', amount: '' };

export default function Expenses() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [form, setForm] = useState({ ...EMPTY, id: newId() });
  const [filter, setFilter] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const kept = useOutbox().filter((i) => i.kind === 'expense');
  const expenses = useQuery({ queryKey: ['gym', gymId, 'expenses'], queryFn: () => getExpenses(gymId), enabled: !!gymId });
  const add = useMutation({
    // The id goes along, so a retry after a dropped connection can't record it twice.
    mutationFn: () => {
      const body = { id: form.id, category: form.category, description: form.description.trim(), amount: Number(form.amount) };
      return sendOrKeep({ id: form.id, kind: 'expense', label: `${formatMoney(body.amount)}, ${body.description}`, path: `/expenses/gym/${gymId}`, body }, (date) => ({ date }));
    },
    onSuccess: () => {
      setForm({ ...EMPTY, id: newId() });
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'expenses'] });
    },
  });

  const remove = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'expenses'] }),
    onSettled: () => setRemoving(undefined),
  });
  const counts = countBy(expenses.data?.expenses, (e) => e.category);
  const items = expenses.data?.expenses.filter((e) => !filter || e.category === filter);
  const total = items?.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <QueryList
      edges={['bottom']}
      query={expenses}
      items={items}
      keyExtractor={(e) => e.id}
      header={
        <>
        <Card>
          <Text variant="heading">Add an expense</Text>
          <FormError error={add.error} />
          <Chips label="Category" options={EXPENSE_CATEGORIES} value={form.category} onChange={(category) => setForm({ ...form, category: category! })} text={categoryName} required />
          <Field label="Description" value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
          <Field label="Amount (₹)" keyboardType="decimal-pad" value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} />
          <Button label="Add expense" onPress={() => add.mutate()} loading={add.isPending} disabled={form.description.trim().length < 2 || !(Number(form.amount) > 0)} />
          {add.data === 'kept' ? <Text color={colors.success} accessibilityLiveRegion="polite">Saved here. It will be sent when the internet is back.</Text> : null}
        </Card>
        {kept.map((i) => <ListRow key={i.id} title={i.label} subtitle={formatDate(i.at)} right={<StatusPill status={i.error ? 'Not saved' : 'Waiting'} tone={i.error ? 'danger' : 'warning'} />} />)}
        <Chips label="Show" options={[...counts.keys()]} value={filter} onChange={setFilter} all="All" text={categoryName} />
        {items?.length ? <Text muted>{items.length} {items.length === 1 ? 'expense' : 'expenses'}, {formatMoney(total)}</Text> : null}
        <FormError error={remove.error} />
        </>
      }
      renderItem={(e) => (
        <ListRow
          title={`${formatMoney(e.amount)}, ${e.description}`}
          subtitle={`${categoryName(e.category)}, ${formatDate(e.date)}`}
          right={
            // Two presses, so one slip can't delete it.
            <Button
              compact
              variant={removing === e.id ? 'danger' : 'ghost'}
              label={removing === e.id ? 'Delete for good' : 'Delete'}
              loading={remove.isPending && remove.variables === e.id}
              onPress={() => (removing === e.id ? remove.mutate(e.id) : setRemoving(e.id))}
            />
          }
        />
      )}
      empty={{ title: 'No expenses yet', body: 'Rent, repairs and other costs appear here.' }}
    />
  );
}
