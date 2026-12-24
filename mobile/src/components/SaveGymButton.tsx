import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { getSavedGyms, setGymSaved } from '../api/more';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch } from '../theme';
import { PressScale } from './Motion';

export function SaveGymButton({ gymId, name, style }: { gymId: string; name: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['saved-gyms'], queryFn: getSavedGyms, staleTime: 60_000 });
  const saved = !!data?.some((g) => g.id === gymId);
  const toggle = useMutation({
    mutationFn: () => setGymSaved(gymId, !saved),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-gyms'] }),
  });
  // The heart answers the tap straight away and goes back if saving fails.
  const on = toggle.isPending ? !saved : saved;
  return (
    <PressScale
      onPress={() => toggle.mutate()}
      disabled={!data || toggle.isPending}
      accessibilityRole="button"
      accessibilityLabel={on ? `Remove ${name} from saved gyms` : `Save ${name}`}
      accessibilityState={{ selected: on }}
      style={[styles.button, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={22} color={on ? colors.accent : colors.text} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
