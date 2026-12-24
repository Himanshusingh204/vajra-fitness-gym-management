import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SITE_URL } from '@/api/session';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { FormError } from '@/components/States';
import { QueryList } from '@/components/QueryList';
import { Text } from '@/components/Text';
import { useMemberProfile, useMyFees } from '@/hooks/useMemberData';
import { formatDate, formatMoney, isOverdue, isOutstandingFee } from '@/lib/format';
import { saveFile } from '@/lib/saveFile';
import { space } from '@/theme';

export default function MemberPayments() {
  const profile = useMemberProfile();
  const fees = useMyFees(profile.data?.id);
  const [receiptError, setReceiptError] = useState<unknown>(null);
  const outstanding = (fees.data ?? []).filter(isOutstandingFee).reduce((sum, f) => sum + Number(f.amount), 0);

  return (
    <QueryList
      title="Payments"
      query={profile.data ? fees : profile}
      items={fees.data}
      keyExtractor={(f) => f.id}
      header={
        fees.data?.length ? (
          <>
            <FormError error={receiptError} />
            <Card>
              <Text variant="label" muted>
                Outstanding
              </Text>
              <Text variant="title">{formatMoney(outstanding)}</Text>
              <Text variant="small" muted>
                Pay at the front desk or online from the website.
              </Text>
              {outstanding > 0 && <Button label="Pay on the website" icon="open-outline" onPress={() => Linking.openURL(`${SITE_URL}/dashboard/payments`)} />}
            </Card>
          </>
        ) : null
      }
      renderItem={(f) => (
        <ListRow
          icon="receipt-outline"
          title={formatMoney(f.amount)}
          subtitle={
            f.status === 'PAID'
              ? `Paid ${formatDate(f.paymentDate)}${f.paymentMethod ? `, ${f.paymentMethod.toLowerCase().replace('_', ' ')}` : ''}`
              : isOutstandingFee(f) ? `Due ${formatDate(f.dueDate)}` : f.status.toLowerCase().replaceAll('_', ' ')
          }
          accessibilityHint={f.status === 'PAID' ? 'Opens the receipt' : undefined}
          onPress={
            f.status === 'PAID'
              ? () => {
                  setReceiptError(null);
                  saveFile(`/fees/${f.id}/receipt`, `receipt-${f.id.slice(0, 8)}`, 'pdf')
                    .then((opened) => !opened && setReceiptError('Receipts open in the phone or Windows app, and on the website.'))
                    .catch(setReceiptError);
                }
              : undefined
          }
          right={
            <View style={styles.pill}>
              <StatusPill status={isOverdue(f) ? 'OVERDUE' : f.status} />
            </View>
          }
        />
      )}
      empty={{ title: 'No payments yet', body: 'Fees your gym records for you appear here.' }}
    />
  );
}

const styles = StyleSheet.create({
  pill: { marginLeft: space.sm },
});
