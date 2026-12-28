import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';

/** Long enough to read the longer lines comfortably (was 4.5 s, too fast to read). */
export const TAGLINE_MS = 20_000;

/**
 * Cycles through funny one-liners, fading from one to the next every few seconds.
 * Starts at a random line so each visit feels different. Swaps without animation under reduced motion.
 */
export function RotatingTagline({
  lines,
  intervalMs = TAGLINE_MS,
  startAt,
}: {
  lines: string[];
  intervalMs?: number;
  /** Fixed first line (tests); random by default. */
  startAt?: number;
}) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(() => startAt ?? Math.floor(Math.random() * Math.max(lines.length, 1)));

  useEffect(() => {
    if (lines.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % lines.length), intervalMs);
    return () => clearInterval(timer);
  }, [lines.length, intervalMs]);

  const line = lines[index % Math.max(lines.length, 1)] ?? '';
  return (
    // Fixed height so the layout below doesn't jump when lines of different length swap.
    <View style={styles.box} testID="tagline">
      <Animated.View
        key={index}
        entering={reducedMotion ? undefined : FadeIn.duration(450)}
        exiting={reducedMotion ? undefined : FadeOut.duration(250)}>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          {line}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: 76, justifyContent: 'center', width: '100%' },
  text: { textAlign: 'center', fontStyle: 'italic' },
});
