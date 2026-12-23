import { useMutation, useQuery } from '@tanstack/react-query';
import { bookClass, getClasses } from '@/api/more';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useMemberProfile } from '@/hooks/useMemberData';

export default function Classes() {
  const profile = useMemberProfile();
  const gymId = profile.data?.gymId;
  const classes = useQuery({ queryKey: ['member', 'classes', gymId], queryFn: () => getClasses(gymId!), enabled: !!gymId });
  const book = useMutation({ mutationFn: bookClass });

  return (
    <QueryList
      edges={['bottom']}
      query={gymId ? classes : profile}
      items={classes.data?.filter((c) => c.isActive)}
      keyExtractor={(c) => c.id}
      header={<FormError error={book.error} />}
      renderItem={(c) => {
        const booked = book.isSuccess && book.variables === c.id;
        return (
          <Card>
            <Text variant="heading">{c.name}</Text>
            <Text muted>{[c.dayOfWeek, c.startTime, `${c.duration} min`].filter(Boolean).join(', ')}</Text>
            {c.trainer || c.location ? (
              <Text variant="small" muted>
                {[c.trainer && `With ${c.trainer.user.username}`, c.location].filter(Boolean).join(', ')}
              </Text>
            ) : null}
            {c.description ? <Text muted>{c.description}</Text> : null}
            <Button
              label={booked ? 'Booked' : 'Book a place'}
              variant={booked ? 'secondary' : 'primary'}
              onPress={() => book.mutate(c.id)}
              loading={book.isPending && book.variables === c.id}
              disabled={booked || book.isPending}
            />
          </Card>
        );
      }}
      empty={{ title: 'No classes yet', body: 'Group classes your gym adds appear here.' }}
    />
  );
}
