import { Linking, StyleSheet, View } from 'react-native';
import { whatsappLink } from '../lib/format';
import { space } from '../theme';
import { Button } from './Button';

export function ContactButtons({ phone, text }: { phone?: string | null; text: string }) {
  if (!phone) return null;
  return (
    <View style={styles.row}>
      <Button compact variant="secondary" icon="call-outline" label="Call" onPress={() => Linking.openURL(`tel:${phone}`)} />
      <Button compact variant="secondary" icon="logo-whatsapp" label="WhatsApp" onPress={() => Linking.openURL(whatsappLink(phone, text))} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
