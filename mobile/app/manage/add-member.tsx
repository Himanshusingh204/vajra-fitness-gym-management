import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { addMember, setMemberStatus } from '@/api/manage';
import { getPlans } from '@/api/more';
import { Button } from '@/components/Button';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatMoney } from '@/lib/format';
import { email as emailRule, name as nameRule, optionalPhone } from '@/lib/validation';

export default function AddMember() {
  const gymId = useWorkGym()!;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [planId, setPlanId] = useState<string>();
  const [checked, setChecked] = useState(false);
  const plans = useQuery({ queryKey: ['gym', gymId, 'plans'], queryFn: () => getPlans(gymId), enabled: !!gymId });
  const active = plans.data?.filter((p) => p.isActive) ?? [];

  const problem = (rule: { safeParse: (v: string) => { success: boolean; error?: { issues: { message: string }[] } } }, value: string) =>
    rule.safeParse(value).error?.issues[0]?.message;
  const errors = { name: problem(nameRule, form.name), email: problem(emailRule, form.email), phone: problem(optionalPhone, form.phone) };

  const add = useMutation({
    mutationFn: async () => {
      const { memberDetails } = await addMember(gymId, { username: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || undefined, planId });
      // If this step fails they are still added; their page offers "Approve".
      if (planId) await setMemberStatus(memberDetails.id, 'ACTIVE').catch(() => {});
      return memberDetails.id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ['gym', gymId] });
      router.replace({ pathname: '/members/[id]', params: { id } });
    },
  });

  const submit = () => {
    setChecked(true);
    if (!errors.name && !errors.email && !errors.phone) add.mutate();
  };

  return (
    <Screen edges={['bottom']}>
      <FormError error={add.error} />
      <Field label="Full name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} error={checked ? errors.name : undefined} autoCapitalize="words" />
      <Field label="Email" value={form.email} onChangeText={(email) => setForm({ ...form, email })} error={checked ? errors.email : undefined} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field label="Mobile number (optional)" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} error={checked ? errors.phone : undefined} keyboardType="phone-pad" />
      <Chips label="Plan" options={active.map((p) => p.id)} value={planId} onChange={setPlanId} text={(id) => { const p = active.find((x) => x.id === id)!; return `${p.name}, ${formatMoney(p.price)}`; }} />
      <Text variant="small" muted>
        {planId ? 'Their membership starts today and its fee is added as unpaid.' : 'Without a plan they are added as waiting for approval.'} They get an email to set their password.
      </Text>
      <Button label="Add member" icon="person-add-outline" onPress={submit} loading={add.isPending} />
    </Screen>
  );
}
