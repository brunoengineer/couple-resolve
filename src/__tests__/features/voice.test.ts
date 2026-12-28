import { appendSegment, speechLocale, voiceErrorKind } from '@/features/voice/transcript';
import { formatSeconds } from '@/features/voice/use-countdown';

describe('appendSegment', () => {
  it.each([
    ['', 'hello', 'hello'],
    ['I think', 'pizza is better', 'I think pizza is better'],
    ['I think   ', '  pizza  ', 'I think pizza'],
    ['Typed text.', '', 'Typed text.'],
    ['Typed text.', '   ', 'Typed text.'],
  ])('appendSegment(%j, %j) → %j', (base, segment, expected) => {
    expect(appendSegment(base, segment)).toBe(expected);
  });
});

describe('speechLocale', () => {
  it('maps app languages to recognizer locales', () => {
    expect(speechLocale('pt-BR')).toBe('pt-BR');
    expect(speechLocale('en')).toBe('en-US');
  });
});

describe('voiceErrorKind', () => {
  it.each([
    ['aborted', null],
    ['no-speech', null],
    ['speech-timeout', null],
    ['not-allowed', 'denied'],
    ['network', 'network'],
    ['service-not-allowed', 'unavailable'],
    ['language-not-supported', 'unavailable'],
    ['audio-capture', 'other'],
    ['busy', 'other'],
  ])('%s → %s', (code, kind) => {
    expect(voiceErrorKind(code)).toBe(kind);
  });
});

describe('formatSeconds', () => {
  it.each([
    [120, '2:00'],
    [125, '2:05'],
    [59, '0:59'],
    [0, '0:00'],
  ])('%i → %s', (s, text) => {
    expect(formatSeconds(s)).toBe(text);
  });
});
