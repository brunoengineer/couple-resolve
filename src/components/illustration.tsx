import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/**
 * The app's illustrations (coral = partner A, blue = partner B), generated locally with ComfyUI.
 * Aspect ratios match the files so layout never jumps while an image loads.
 */
const ILLUSTRATIONS = {
  hero: { source: require('@/assets/images/illustrations/hero.png'), ratio: 1024 / 726 },
  handoff: { source: require('@/assets/images/illustrations/handoff.png'), ratio: 1024 / 642 },
  judging: { source: require('@/assets/images/illustrations/judging.png'), ratio: 1024 / 830 },
  jury: { source: require('@/assets/images/illustrations/jury.png'), ratio: 1024 / 1151 },
  suspense: { source: require('@/assets/images/illustrations/suspense.png'), ratio: 1024 / 732 },
  'winner-a': { source: require('@/assets/images/illustrations/winner-a.png'), ratio: 1024 / 751 },
  'winner-b': { source: require('@/assets/images/illustrations/winner-b.png'), ratio: 1024 / 754 },
  tie: { source: require('@/assets/images/illustrations/tie.png'), ratio: 1024 / 652 },
  'empty-history': { source: require('@/assets/images/illustrations/empty-history.png'), ratio: 1024 / 1047 },
  fight: { source: require('@/assets/images/illustrations/fight.png'), ratio: 1024 / 637 },
  // The winner lounges with the ticket while the loser gives a massage (coral and blue versions).
  'ticket-a': { source: require('@/assets/images/illustrations/ticket-a.png'), ratio: 1024 / 826 },
  'ticket-b': { source: require('@/assets/images/illustrations/ticket-b.png'), ratio: 1024 / 826 },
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
