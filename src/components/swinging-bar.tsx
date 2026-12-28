import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';

/** Suspense bar: swings back and forth between the two partners, faster and wider over time. */
export function SwingingBar({ nameA, nameB }: { nameA: string; nameB: string }) {
  const reducedMotion = useReducedMotion();
  const split = useSharedValue(50);

  useEffect(() => {
    if (reducedMotion) return;
    const swing = (to: number, ms: number) => withTiming(to, { duration: ms, easing: Easing.inOut(Easing.sin) });
    split.value = withSequence(
      swing(40, 350),
      swing(60, 600),
      swing(35, 500),
      swing(65, 450),
      withRepeat(withSequence(swing(30, 350), swing(70, 350)), -1, true),
    );
    return () => cancelAnimation(split);
  }, [reducedMotion, split]);

  const leftStyle = useAnimatedStyle(() => ({ flex: split.value }));
  const rightStyle = useAnimatedStyle(() => ({ flex: 100 - split.value }));

  return (
    <View style={styles.wrap} testID="swinging-bar" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.bar}>
        <Animated.View style={[{ backgroundColor: Brand.partnerA }, leftStyle]} />
        <Animated.View style={[{ backgroundColor: Brand.partnerB }, rightStyle]} />
      </View>
      <View style={styles.labels}>
        <ThemedText type="smallBold">{nameA}</ThemedText>
        <ThemedText type="smallBold">?</ThemedText>
        <ThemedText type="smallBold">{nameB}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two, width: '100%' },
  bar: { flexDirection: 'row', height: 28, borderRadius: 14, overflow: 'hidden' },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
});
