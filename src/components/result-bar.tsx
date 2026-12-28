import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCountUp } from '@/features/fx/use-count-up';

export const SETTLE_MS = 1400;

/**
 * The split bar (e.g. 55 | 45). Partner A on the left in coral, partner B on the right in blue.
 * With `animate`, the bar settles from the middle while both numbers count up from 0.
 */
export function ResultBar({
  percentA,
  percentB,
  nameA,
  nameB,
  animate = false,
}: {
  percentA: number;
  percentB: number;
  nameA: string;
  nameB: string;
  animate?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const moving = animate && !reducedMotion;
  const split = useSharedValue(moving ? 50 : percentA);

  useEffect(() => {
    split.value = moving
      ? withTiming(percentA, { duration: SETTLE_MS, easing: Easing.out(Easing.back(1.4)) })
      : percentA;
  }, [moving, percentA, split]);

  const leftStyle = useAnimatedStyle(() => ({ flex: Math.max(split.value, 0.0001) }));
  const rightStyle = useAnimatedStyle(() => ({ flex: Math.max(100 - split.value, 0.0001) }));
  const shownA = useCountUp(percentA, SETTLE_MS, moving);
  const shownB = useCountUp(percentB, SETTLE_MS, moving);

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${nameA} ${percentA}%, ${nameB} ${percentB}%`}
      testID="result-bar">
      <View style={styles.labels}>
        <ThemedText style={[styles.percent, { color: Brand.partnerA }]}>{shownA}%</ThemedText>
        <ThemedText style={[styles.percent, { color: Brand.partnerB }]}>{shownB}%</ThemedText>
      </View>
      <View style={styles.bar}>
        <Animated.View style={[{ backgroundColor: Brand.partnerA }, leftStyle]} />
        <Animated.View style={[{ backgroundColor: Brand.partnerB }, rightStyle]} />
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
