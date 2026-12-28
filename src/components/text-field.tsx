import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  error,
  maxLength,
  autoFocus,
  secure = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  error?: string;
  maxLength?: number;
  autoFocus?: boolean;
  /** Hides the text (passwords, API keys) and turns off autocorrect. */
  secure?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        multiline={multiline}
        maxLength={maxLength}
        autoFocus={autoFocus}
        secureTextEntry={secure}
        autoCapitalize={secure ? 'none' : undefined}
        autoCorrect={secure ? false : undefined}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multiline,
          { color: theme.text, backgroundColor: theme.backgroundElement },
          error ? styles.inputError : null,
        ]}
      />
      {error ? (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  input: {
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  multiline: { minHeight: 160 },
  inputError: { borderColor: Brand.primary },
  error: { color: Brand.primary },
});
