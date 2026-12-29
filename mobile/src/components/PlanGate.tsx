import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { SITE_URL } from '../api/session';
import { usePlan } from '../hooks/usePlan';
import { SCREEN_FEATURE } from '../lib/planFeatures';
import { Button } from './Button';
import { Screen } from './Screen';
import { EmptyState, Loading } from './States';

/** Shows a lock in place of a screen the gym's plan leaves out. */
export function PlanGate({ screen, children }: { screen: string; children: ReactNode }) {
  const { isPending, isLocked } = usePlan();
  const feature = SCREEN_FEATURE[screen];
  if (!feature) return children;
  if (isPending) return <Screen edges={['bottom']}><Loading /></Screen>;
  if (!isLocked(feature)) return children;
  return (
    <Screen edges={['bottom']}>
      <EmptyState icon="lock-closed-outline" title="Not in your plan" body="Upgrade to unlock it. Anything you saved here before is kept." />
      <Button label="See plans" icon="open-outline" onPress={() => Linking.openURL(`${SITE_URL}/subscription`)} />
    </Screen>
  );
}
