import { useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { deleteAccount } from '@/api/more';
import { SITE_URL } from '@/api/session';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useAuth } from '@/providers/AuthProvider';

export default function DeleteAccount() {
  const { signOut, user } = useAuth();
  const isOwner = user?.role === 'GYM_ADMIN';
  const router = useRouter();
  const [password, setPassword] = useState('');

  const remove = useMutation({
    mutationFn: () => deleteAccount(password),
    onSuccess: async ({ status }) => {
      if (status !== 'DELETED') return;
      await signOut();
    },
  });

  if (remove.data?.status === 'REQUESTED') {
    return (
      <Screen edges={['bottom']}>
        <Card>
          <Text variant="heading">Request sent</Text>
          <Text muted>{remove.data.message}</Text>
          <Button label="Back" variant="secondary" onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Text>
        {isOwner
          ? 'Your members and staff depend on your gym, so our team contacts you before closing it.'
          : 'This removes your personal details and signs you out everywhere. Your gym keeps payment records without your name. It cannot be undone.'}
      </Text>
      <FormError error={remove.error} />
      <Field label="Enter your password to confirm" password value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" />
      <Button
        label={isOwner ? 'Send request' : 'Delete my account'}
        variant="danger"
        onPress={() => remove.mutate()}
        disabled={!password}
        loading={remove.isPending || remove.data?.status === 'DELETED'}
      />
      <Button label="What gets deleted" variant="ghost" onPress={() => Linking.openURL(`${SITE_URL}/delete-account`)} />
    </Screen>
  );
}
