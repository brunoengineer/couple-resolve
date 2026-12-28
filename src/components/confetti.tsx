import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Brand } from '@/constants/theme';

const PIECES = 36;
export const CONFETTI_MS = 2600;

interface Piece {
  x: number;
  delay: number;
  drift: number;
  spin: number;
  size: number;
  color: string;
  round: boolean;
}

/** Deterministic pseudo-random numbers, so a burst looks the same in every test run. */
function makePieces(colors: string[], width: number): Piece[] {
  let seed = 42;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: PIECES }, (_, i) => ({
    x: rand() * width,
    delay: rand() * 500,
    drift: (rand() - 0.5) * 120,
    spin: (rand() - 0.5) * 720,
    size: 6 + rand() * 6,
    color: colors[i % colors.length],
    round: rand() > 0.6,
  }));
}

function ConfettiPiece({ piece, height }: { piece: Piece; height: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      piece.delay,
      withTiming(1, { duration: CONFETTI_MS - piece.delay, easing: Easing.in(Easing.quad) }),
    );
  }, [piece.delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.85 ? 1 : (1 - progress.value) / 0.15,
    transform: [
      { translateX: piece.drift * progress.value },
      { translateY: -40 + (height + 80) * progress.value },
      { rotate: `${piece.spin * progress.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: piece.x,
          width: piece.size,
          height: piece.round ? piece.size : piece.size * 1.6,
          borderRadius: piece.round ? piece.size / 2 : 2,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

/** A one-off confetti burst over the whole screen. Nothing at all with reduced motion. */
export function Confetti({ colors = [Brand.partnerA, Brand.partnerB, Brand.primary, Brand.draw] }: { colors?: string[] }) {
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => makePieces(colors, width), [colors, width]);
  if (reducedMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="confetti">
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} piece={p} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
});
