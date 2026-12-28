import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Wins toward the next ticket as filled/empty dots (e.g. 2 of 3 → ●●○). */
export function ProgressDots({
  wins,
  total,
  color,
  label,
}: {
  wins: number;
  total: number;
  color: string;
  label: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={label} testID="progress-dots">
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < wins ? { backgroundColor: color, borderColor: color } : { borderColor: theme.textSecondary },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
