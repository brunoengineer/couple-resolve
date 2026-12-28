import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';

/**
 * How long a line stays: a base plus reading time per character, so short jokes move on
 * sooner and long ones get time to be read. About 7–12 s for the current lines.
 */
export const TAGLINE_BASE_MS = 4500;
export const TAGLINE_MS_PER_CHAR = 65;
export const TAGLINE_MIN_MS = 7000;
export const TAGLINE_MAX_MS = 13_000;

export function taglineDuration(line: string): number {
  return Math.min(TAGLINE_MAX_MS, Math.max(TAGLINE_MIN_MS, TAGLINE_BASE_MS + line.length * TAGLINE_MS_PER_CHAR));
}

/**
 * Cycles through funny one-liners, fading from one to the next every few seconds.
 * Starts at a random line so each visit feels different. Swaps without animation under reduced motion.
 */
export function RotatingTagline({
  lines,
  startAt,
}: {
  lines: string[];
  /** Fixed first line (tests); random by default. */
  startAt?: number;
}) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(() => startAt ?? Math.floor(Math.random() * Math.max(lines.length, 1)));

  const line = lines[index % Math.max(lines.length, 1)] ?? '';

  useEffect(() => {
    if (lines.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % lines.length), taglineDuration(line));
    return () => clearTimeout(timer);
  }, [lines.length, line]);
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
