import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getNutrition } from '@/api/more';
import { Card } from '@/components/Card';
import { QueryList } from '@/components/QueryList';
import { Text } from '@/components/Text';

const parseMeals = (raw: string): { label: string; items: string }[] => {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

export default function Nutrition() {
  const plans = useQuery({ queryKey: ['member', 'nutrition'], queryFn: getNutrition });
  return (
    <QueryList
      edges={['bottom']}
      query={plans}
      items={plans.data}
      keyExtractor={(p) => p.id}
      renderItem={(p) => (
        <Card>
          <Text variant="heading">{p.title}</Text>
          {p.assignedBy ? <Text variant="small" muted>From {p.assignedBy.username}</Text> : null}
          {p.calories ? <Text muted>{p.calories} kcal a day</Text> : null}
          {parseMeals(p.meals).map((m, i) => (
            <View key={`${m.label}-${i}`}>
              <Text variant="label">{m.label}</Text>
              <Text muted>{m.items}</Text>
            </View>
          ))}
        </Card>
      )}
      empty={{ title: 'No nutrition plan yet', body: 'Plans your trainer writes, and ones you add on the website, appear here.' }}
    />
  );
}
