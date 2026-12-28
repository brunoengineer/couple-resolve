import en from '@/i18n/en.json';
import ptBR from '@/i18n/pt-BR.json';

/** Lists every key path, e.g. "home.start". */
function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('translations', () => {
  it('pt-BR has exactly the same keys as English', () => {
    expect(keys(ptBR).sort()).toEqual(keys(en).sort());
  });

  it('has no empty strings', () => {
    for (const dict of [en, ptBR]) {
      const flat = keys(dict).map((path) => path.split('.').reduce<any>((o, k) => o[k], dict));
      expect(flat.every((s) => typeof s === 'string' && s.trim().length > 0)).toBe(true);
    }
  });
});
