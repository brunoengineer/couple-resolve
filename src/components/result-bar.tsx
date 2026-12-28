import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';

/** The split bar (e.g. 55 | 45). Partner A on the left in coral, partner B on the right in blue. */
export function ResultBar({
  percentA,
  percentB,
  nameA,
  nameB,
}: {
  percentA: number;
  percentB: number;
  nameA: string;
  nameB: string;
}) {
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${nameA} ${percentA}%, ${nameB} ${percentB}%`}
      testID="result-bar">
      <View style={styles.labels}>
        <ThemedText style={[styles.percent, { color: Brand.partnerA }]}>{percentA}%</ThemedText>
        <ThemedText style={[styles.percent, { color: Brand.partnerB }]}>{percentB}%</ThemedText>
      </View>
      <View style={styles.bar}>
        <View style={{ flex: Math.max(percentA, 0.0001), backgroundColor: Brand.partnerA }} />
        <View style={{ flex: Math.max(percentB, 0.0001), backgroundColor: Brand.partnerB }} />
      </View>
      <View style={styles.labels}>
        <ThemedText type="smallBold">{nameA}</ThemedText>
        <ThemedText type="smallBold">{nameB}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two, width: '100%' },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  percent: { fontSize: 32, lineHeight: 40, fontWeight: 800 },
  bar: { flexDirection: 'row', height: 28, borderRadius: 14, overflow: 'hidden' },
});
