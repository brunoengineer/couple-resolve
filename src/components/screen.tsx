import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/** Page container: safe area, scrolling, centered column, and an optional footer pinned at the bottom. */
export function Screen({
  children,
  footer,
  center = false,
  overlay,
  testID,
}: {
  children: ReactNode;
  footer?: ReactNode;
  center?: boolean;
  /** Drawn above everything and ignoring touches (e.g. confetti). */
  overlay?: ReactNode;
  testID?: string;
}) {
  return (
    <ThemedView style={styles.root} testID={testID}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={[styles.content, center && styles.center]}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
      {overlay}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.three },
  center: { justifyContent: 'center' },
  footer: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.four, gap: Spacing.two },
});
