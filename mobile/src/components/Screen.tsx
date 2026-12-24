import { Children, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useWide } from '../hooks/useWide';
import { useTheme } from '../providers/ThemeProvider';
import { maxContentWidth, space, wideContentWidth } from '../theme';
import { Rise } from './Motion';
import { Text } from './Text';

type Props = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  // Shown to the right of the title.
  action?: ReactNode;
  // Screens inside a stack with a header do not need the top inset.
  edges?: Edge[];
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
};

export function Screen({ children, title, subtitle, action, edges = ['top'], scroll = true, refreshing, onRefresh }: Props) {
  const { colors } = useTheme();
  const width = { maxWidth: useWide() ? wideContentWidth : maxContentWidth };

  const header = title ? (
    <View style={styles.header}>
      <View style={styles.titles}>
        <Text variant="title">{title}</Text>
        {subtitle ? <Text muted>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  ) : null;

  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
              ) : undefined
            }
          >
            <View style={[styles.column, width]}>
              {header}
              {/* The key keeps each part in place when the ones around it come and go. */}
              {Children.toArray(children).map((child, i) => (
                <Rise key={typeof child === 'object' && 'key' in child ? child.key : i} index={i}>
                  {child}
                </Rise>
              ))}
            </View>
          </ScrollView>
        ) : (
          <View style={[styles.fill, styles.column, width, styles.fixed]}>
            {header}
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: space.lg, paddingVertical: space.lg },
  fixed: { paddingHorizontal: space.lg, paddingTop: space.lg },
  column: { width: '100%', alignSelf: 'center', gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titles: { flex: 1, gap: space.xs },
});
