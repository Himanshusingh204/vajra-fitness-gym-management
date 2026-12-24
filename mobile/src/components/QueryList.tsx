import type { ReactElement, ReactNode } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '../providers/ThemeProvider';
import { maxContentWidth, space } from '../theme';
import { Rise } from './Motion';
import { EmptyState, ErrorState, SkeletonRows } from './States';
import { Text } from './Text';

// Satisfied by both useQuery and useInfiniteQuery results.
type ListQuery = { isPending: boolean; isError: boolean; error: unknown; isRefetching: boolean; refetch: () => unknown };

type Props<T> = {
  query: ListQuery;
  items: T[] | undefined;
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  title?: string;
  subtitle?: string;
  header?: ReactNode;
  empty: { title: string; body?: string };
  edges?: Edge[];
  onEndReached?: () => void;
  footer?: ReactElement;
};

export function QueryList<T>({ query, items, renderItem, keyExtractor, title, subtitle, header, empty, edges = ['top'], onEndReached, footer }: Props<T>) {
  const { colors } = useTheme();

  const top = (
    <View style={styles.top}>
      {title ? (
        <View style={styles.heading}>
          <Text variant="title">{title}</Text>
          {subtitle ? <Text muted>{subtitle}</Text> : null}
        </View>
      ) : null}
      {header}
    </View>
  );

  let fallback: ReactElement | null = null;
  if (query.isPending) fallback = <SkeletonRows />;
  else if (query.isError && !items?.length) fallback = <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  else fallback = <EmptyState title={empty.title} body={empty.body} />;

  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.background }]}>
      <FlatList
        data={query.isPending ? [] : (items ?? [])}
        keyExtractor={keyExtractor}
        renderItem={({ item, index }) => (
          <Rise index={index} style={styles.item}>
            {renderItem(item)}
          </Rise>
        )}
        ListHeaderComponent={top}
        ListEmptyComponent={fallback}
        ListFooterComponent={footer}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      />
    </SafeAreaView>
  );
}

const column = { width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingVertical: space.lg, flexGrow: 1 },
  top: { ...column, gap: space.lg, marginBottom: space.md },
  heading: { gap: space.xs },
  item: { ...column, marginBottom: space.sm },
});
