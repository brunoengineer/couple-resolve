import { useEffect, useState } from 'react';

/**
 * Counts from 0 up to `target` over `durationMs` (ease-out). Returns `target` at once when
 * `enabled` is false (e.g. reduced motion), so numbers are always correct in the end.
 */
export function useCountUp(target: number, durationMs = 1400, enabled = true): number {
  const [value, setValue] = useState(enabled ? 0 : target);

  useEffect(() => {
    if (!enabled) return;
    const steps = Math.max(1, Math.round(durationMs / 40));
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const t = step / steps;
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(step >= steps ? target : Math.round(target * eased));
      if (step >= steps) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [target, durationMs, enabled]);

  return enabled ? value : target;
}
