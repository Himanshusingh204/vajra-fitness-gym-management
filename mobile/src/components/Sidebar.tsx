import { useCallback, useEffect } from 'react';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SITE_URL } from '../api/session';
import type { Me } from '../api/types';
import { desktop } from '../lib/desktop';
import { roleName } from '../lib/roles';
import { sideLinks } from '../lib/sidebar';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch, radius, space } from '../theme';
import { Avatar } from './Avatar';
import { PressScale } from './Motion';
import { Text } from './Text';

// Goes to a section from anywhere, closing whatever was open on top of the tabs.
export function useOpenSection() {
  const router = useRouter();
  return useCallback(
    (href: Href) => {
      if (router.canDismiss()) router.dismissAll();
      router.navigate(href);
    },
    [router],
  );
}

export function Sidebar({ user }: { user: Me }) {
  const { colors } = useTheme();
  const path = usePathname();
  const open = useOpenSection();
  const links = sideLinks(user.role, !!desktop);

  // Ctrl+1 to Ctrl+9 open the first nine sections.
  useEffect(() => {
    if (!desktop) return;
    const onKey = (e: KeyboardEvent) => {
      const link = e.ctrlKey && !e.altKey && !e.shiftKey ? links[Number(e.key) - 1] : undefined;
      if (!link) return;
      e.preventDefault();
      open(link.href);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.brand}>
        <Image source={require('../../assets/splash-icon.png')} style={styles.logo} accessible={false} accessibilityIgnoresInvertColors />
        <Text variant="label" style={styles.name}>
          Kavach Fitness
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.links} accessibilityRole="tablist">
        {links.map((link) => {
          const active = path === link.href;
          return (
            <PressScale
              key={link.href}
              onPress={() => open(link.href)}
              accessibilityRole="tab"
              accessibilityLabel={link.label}
              accessibilityState={{ selected: active }}
              style={[styles.link, active && { backgroundColor: colors.accentSoft }]}
            >
              <Ionicons name={active ? (link.icon.replace('-outline', '') as typeof link.icon) : link.icon} size={20} color={active ? colors.accent : colors.textMuted} />
              <Text variant="label" color={active ? colors.accent : colors.text}>
                {link.label}
              </Text>
            </PressScale>
          );
        })}
      </ScrollView>
      <PressScale onPress={() => Linking.openURL(SITE_URL)} accessibilityRole="link" accessibilityLabel="Open the website" style={styles.link}>
        <Ionicons name="open-outline" size={20} color={colors.textMuted} />
        <Text variant="label" muted>
          Open the website
        </Text>
      </PressScale>
      <View style={[styles.person, { borderColor: colors.border }]}>
        <Avatar name={user.username} size={38} />
        <View style={styles.name}>
          <Text variant="label" numberOfLines={1}>
            {user.username}
          </Text>
          <Text variant="small" muted>
            {roleName[user.role]}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: 236, borderRightWidth: 1, padding: space.md, gap: space.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm },
  logo: { width: 34, height: 34 },
  name: { flex: 1 },
  links: { gap: 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouch, paddingHorizontal: space.md, borderRadius: radius.control },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, paddingTop: space.md, paddingHorizontal: space.sm },
});
