import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/**
 * The app's illustrations (coral = partner A, blue = partner B), generated locally with ComfyUI.
 * Aspect ratios match the files so layout never jumps while an image loads.
 */
const ILLUSTRATIONS = {
  hero: { source: require('@/assets/images/illustrations/hero.png'), ratio: 1024 / 726 },
  handoff: { source: require('@/assets/images/illustrations/handoff.png'), ratio: 1024 / 593 },
  judging: { source: require('@/assets/images/illustrations/judging.png'), ratio: 1024 / 797 },
  jury: { source: require('@/assets/images/illustrations/jury.png'), ratio: 1024 / 1151 },
  suspense: { source: require('@/assets/images/illustrations/suspense.png'), ratio: 1024 / 768 },
  'winner-a': { source: require('@/assets/images/illustrations/winner-a.png'), ratio: 1024 / 938 },
  'winner-b': { source: require('@/assets/images/illustrations/winner-b.png'), ratio: 1024 / 844 },
  tie: { source: require('@/assets/images/illustrations/tie.png'), ratio: 1024 / 620 },
  'empty-history': { source: require('@/assets/images/illustrations/empty-history.png'), ratio: 1024 / 808 },
} as const;

export type IllustrationName = keyof typeof ILLUSTRATIONS;

export function Illustration({
  name,
  maxWidth = 320,
  rounded = false,
}: {
  name: IllustrationName;
  maxWidth?: number;
  /** For opaque art (the suspense stage) shown as a card. */
  rounded?: boolean;
}) {
  const { source, ratio } = ILLUSTRATIONS[name];
  return (
    <View style={styles.wrap} testID={`illustration-${name}`}>
      <Image
        source={source}
        contentFit="contain"
        accessible={false}
        style={[{ width: '100%', maxWidth, aspectRatio: ratio }, rounded && styles.rounded]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center' },
  rounded: { borderRadius: 24, overflow: 'hidden' },
});
