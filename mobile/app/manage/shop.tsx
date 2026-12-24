import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PAYMENT_METHODS } from '@/api/manage';
import { getProducts, sell } from '@/api/shop';
import { Button } from '@/components/Button';
import { Card, ListRow } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { ItemPhoto } from '@/components/ItemPhoto';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { categoryName, formatMoney } from '@/lib/format';
import { useTheme } from '@/providers/ThemeProvider';
import { space } from '@/theme';

export default function Shop() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [method, setMethod] = useState('CASH');
  const products = useQuery({ queryKey: ['gym', gymId, 'products'], queryFn: () => getProducts(gymId), enabled: !!gymId });

  // What is in the cart, at today's price and never more than the stock.
  const lines = (products.data ?? []).flatMap((p) => {
    const quantity = Math.min(cart[p.id] ?? 0, p.stock);
    return quantity > 0 ? [{ ...p, quantity }] : [];
  });
  const total = lines.reduce((sum, l) => sum + Number(l.sellingPrice) * l.quantity, 0);
  const sale = useMutation({
    mutationFn: () => sell(gymId, lines.map((l) => ({ productId: l.id, quantity: l.quantity })), method),
    onSuccess: () => setCart({}),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId] }),
  });
  const change = (id: string, by: number) => {
    sale.reset();
    setCart((now) => ({ ...now, [id]: Math.max(0, (lines.find((l) => l.id === id)?.quantity ?? 0) + by) }));
  };

  const q = search.trim().toLowerCase();
  const low = (p: { stock: number; minimumStock: number }) => p.stock <= p.minimumStock;
  const items = products.data?.filter((p) => p.name.toLowerCase().includes(q) && (!filter || low(p)));

  return (
    <QueryList
      edges={['bottom']}
      query={products}
      items={items}
      keyExtractor={(p) => p.id}
      header={
        <>
          {lines.length ? (
            <Card>
              <Text variant="heading">{formatMoney(total)}</Text>
              <Text muted>{lines.map((l) => `${l.quantity} × ${l.name}`).join(', ')}</Text>
              <Chips label="Paid by" options={PAYMENT_METHODS} value={method} onChange={(m) => setMethod(m!)} text={categoryName} required />
              <FormError error={sale.error} />
              <View style={styles.row}>
                <Button label={`Sell for ${formatMoney(total)}`} icon="checkmark" onPress={() => sale.mutate()} loading={sale.isPending} />
                <Button variant="ghost" label="Clear" onPress={() => setCart({})} disabled={sale.isPending} />
              </View>
            </Card>
          ) : null}
          {sale.isSuccess ? <Text color={colors.success} accessibilityLiveRegion="polite">Sold for {formatMoney(sale.data.finalAmount)}. Stock is updated.</Text> : null}
          <Field label="Search products" value={search} onChangeText={setSearch} autoCorrect={false} />
          <Chips label="Show" options={['Running low']} value={filter} onChange={setFilter} all="All" text={(o) => `${o} ${products.data?.filter(low).length ?? 0}`} />
        </>
      }
      renderItem={(p) => {
        const count = lines.find((l) => l.id === p.id)?.quantity ?? 0;
        return (
          <ListRow
            photo={<ItemPhoto src={p.imageUrl} name={p.name} kind="product" />}
            title={p.name}
            subtitle={`${formatMoney(p.sellingPrice)}, ${p.stock === 0 ? 'out of stock' : `${p.stock} left`}`}
            right={
              <View style={styles.row}>
                {count ? <Button compact variant="secondary" label="−" accessibilityHint={`One less ${p.name}`} onPress={() => change(p.id, -1)} /> : null}
                {count ? <Text variant="label">{count}</Text> : null}
                <Button compact variant={count ? 'secondary' : 'primary'} label={count ? '+' : 'Add'} accessibilityHint={`One more ${p.name}`} onPress={() => change(p.id, 1)} disabled={count >= p.stock} />
              </View>
            }
          />
        );
      }}
      empty={{ title: 'No products here', body: 'Add what you sell on the website, under Inventory & POS.' }}
    />
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm } });
