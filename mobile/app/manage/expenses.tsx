import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addExpense, getExpenses } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow } from '@/components/Card';
import { Field } from '@/components/Field';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, formatMoney, statusLabel } from '@/lib/format';

const EMPTY = { category: '', description: '', amount: '' };

export default function Expenses() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const expenses = useQuery({ queryKey: ['gym', gymId, 'expenses'], queryFn: () => getExpenses(gymId), enabled: !!gymId });
  const add = useMutation({
    mutationFn: () => addExpense(gymId, { category: form.category.trim(), description: form.description.trim(), amount: Number(form.amount) }),
    onSuccess: () => {
      setForm(EMPTY);
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'expenses'] });
    },
  });

  return (
    <QueryList
      edges={['bottom']}
      query={expenses}
      items={expenses.data?.expenses}
      keyExtractor={(e) => e.id}
      header={
        <Card>
          <Text variant="heading">Add an expense</Text>
          <FormError error={add.error} />
          <Field label="Category" placeholder="Rent, electricity, repairs" value={form.category} onChangeText={(category) => setForm({ ...form, category })} />
          <Field label="Description" value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
          <Field label="Amount (₹)" keyboardType="decimal-pad" value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} />
          <Button label="Add expense" onPress={() => add.mutate()} loading={add.isPending} disabled={!form.category.trim() || !form.description.trim() || !(Number(form.amount) > 0)} />
        </Card>
      }
      renderItem={(e) => <ListRow title={`${formatMoney(e.amount)}, ${e.description}`} subtitle={`${statusLabel(e.category)}, ${formatDate(e.date)}`} />}
      empty={{ title: 'No expenses yet', body: 'Rent, repairs and other costs appear here.' }}
    />
  );
}
