import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** A microphone drawn from simple shapes, to match the flat illustration style. */
function MicIcon({ color }: { color: string }) {
  return (
    <View style={styles.icon}>
      <View style={[styles.capsule, { backgroundColor: color }]} />
      <View style={[styles.cradle, { borderColor: color }]} />
      <View style={[styles.stem, { backgroundColor: color }]} />
    </View>
  );
}

/** Round speak/stop button. A ring shows while listening. */
export function MicButton({
  listening,
  onPress,
  disabled = false,
  color,
  speakLabel,
  stopLabel,
}: {
  listening: boolean;
  onPress: () => void;
  disabled?: boolean;
  color: string;
  speakLabel: string;
  stopLabel: string;
}) {
  const label = listening ? stopLabel : speakLabel;
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, busy: listening }}
        disabled={disabled}
        onPress={onPress}
        testID="mic-button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: listening ? '#fff' : color, borderColor: color },
          listening && styles.listening,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}>
        {listening ? (
          <View style={[styles.stopSquare, { backgroundColor: color }]} />
        ) : (
          <MicIcon color="#fff" />
        )}
      </Pressable>
      <ThemedText type="smallBold">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.two },
  button: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
  },
  listening: { borderWidth: 8 },
  pressed: { transform: [{ scale: 0.95 }] },
  disabled: { opacity: 0.4 },
  stopSquare: { width: 26, height: 26, borderRadius: 6 },
  icon: { alignItems: 'center' },
  capsule: { width: 18, height: 28, borderRadius: 9 },
  cradle: {
    width: 30,
    height: 16,
    marginTop: -10,
    borderWidth: 3,
    borderTopWidth: 0,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
  },
  stem: { width: 3, height: 7 },
});
