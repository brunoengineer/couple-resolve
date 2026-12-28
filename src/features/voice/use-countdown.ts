import { useEffect, useState } from 'react';

/**
 * Counts down once per second from `seconds` to 0 while `running` is true.
 * `seconds` of 0 or less means "no timer": `remaining` stays null.
 */
export function useCountdown(seconds: number, running: boolean) {
  const [remaining, setRemaining] = useState<number | null>(seconds > 0 ? seconds : null);

  useEffect(() => {
    if (!running || remaining === null || remaining <= 0) return;
    const timer = setTimeout(() => setRemaining((r) => (r === null ? r : Math.max(0, r - 1))), 1000);
    return () => clearTimeout(timer);
  }, [running, remaining]);

  return { remaining, expired: remaining === 0 };
}

/** 125 → "2:05" */
export function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
