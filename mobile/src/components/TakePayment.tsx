import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markFeePaid, PAYMENT_METHODS } from '../api/manage';
import type { Fee } from '../api/types';
import { categoryName, formatMoney } from '../lib/format';
import { space } from '../theme';
import { Button } from './Button';
import { Chips } from './Chips';
import { FormError } from './States';

/** Records that a member paid a fee at the desk. */
export function TakePayment({ fee }: { fee: Pick<Fee, 'id' | 'amount'> }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('CASH');
  const pay = useMutation({
    mutationFn: () => markFeePaid(fee.id, method),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gym'] });
      queryClient.invalidateQueries({ queryKey: ['member', 'fees'] });
    },
  });
  if (!open) return <Button compact label="Take payment" onPress={() => setOpen(true)} />;
  return (
    <View style={styles.form}>
      <Chips label="Paid by" options={PAYMENT_METHODS} value={method} onChange={(m) => setMethod(m!)} text={categoryName} required />
      <FormError error={pay.error} />
      <View style={styles.row}>
        <Button compact label={`Received ${formatMoney(fee.amount)}`} icon="checkmark" onPress={() => pay.mutate()} loading={pay.isPending} />
        <Button compact variant="ghost" label="Cancel" onPress={() => setOpen(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
