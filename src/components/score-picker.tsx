import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { JURY_LEVELS } from '@/features/debate/jury';
import { useTheme } from '@/hooks/use-theme';

/** Five-step 0–100 picker for one criterion (Couple Jury mode). */
export function ScorePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{label}</ThemedText>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {value}
        </ThemedText>
      </View>
      <View style={styles.row}>
        {JURY_LEVELS.map((level) => {
          const selected = level === value;
          return (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityLabel={`${label} ${level}`}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => onChange(level)}
              style={[
                styles.option,
                { backgroundColor: selected ? Brand.primary : theme.backgroundElement },
              ]}>
              <ThemedText type="smallBold" style={selected ? styles.selectedText : undefined}>
                {level}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: Spacing.two },
  option: { flex: 1, borderRadius: 10, paddingVertical: Spacing.two, alignItems: 'center' },
  selectedText: { color: '#fff' },
});
