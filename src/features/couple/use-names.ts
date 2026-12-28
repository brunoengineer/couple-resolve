import type { Partner } from '@shared/types.ts';
import { useTranslation } from 'react-i18next';

import { useCoupleStore } from './store';

/** The partners' names, with "Partner A/B" as a fallback. */
export function useNames() {
  const { t } = useTranslation();
  const couple = useCoupleStore((s) => s.couple);
  const a = couple?.nameA || t('common.partnerA');
  const b = couple?.nameB || t('common.partnerB');
  return { a, b, of: (p: Partner) => (p === 'a' ? a : b) };
}
