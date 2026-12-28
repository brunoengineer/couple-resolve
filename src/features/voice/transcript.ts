import type { Language } from '@shared/types.ts';

/**
 * Joins already-written text and a newly recognized speech segment with sensible spacing,
 * so speaking after typing (or speaking in several bursts) reads as one argument.
 */
export function appendSegment(base: string, segment: string): string {
  const s = segment.trim();
  if (!s) return base;
  const b = base.replace(/\s+$/, '');
  if (!b) return s;
  return `${b} ${s}`;
}

/** BCP-47 locale for the speech recognizer. */
export function speechLocale(language: Language): string {
  return language === 'pt-BR' ? 'pt-BR' : 'en-US';
}

/** Error codes that only mean "stopped", not a problem worth showing. */
const SILENT_ERRORS = new Set(['aborted', 'no-speech', 'speech-timeout']);

export type VoiceErrorKind = 'denied' | 'network' | 'unavailable' | 'other';

export function voiceErrorKind(code: string): VoiceErrorKind | null {
  if (SILENT_ERRORS.has(code)) return null;
  if (code === 'not-allowed') return 'denied';
  if (code === 'network') return 'network';
  if (code === 'service-not-allowed' || code === 'language-not-supported') return 'unavailable';
  return 'other';
}
