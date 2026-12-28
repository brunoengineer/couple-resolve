import { createTopicPicker, TOPICS } from '@/features/debate/topics';
import { MAX_TOPIC_CHARS } from '@shared/schema.ts';

describe('topic lists', () => {
  it('has hundreds of hand-written topics, the same number in both languages', () => {
    expect(TOPICS.en.length).toBeGreaterThanOrEqual(300);
    expect(TOPICS['pt-BR']).toHaveLength(TOPICS.en.length);
  });

  it.each(['en', 'pt-BR'] as const)('%s: no duplicates, and every topic is a valid debate topic', (lang) => {
    const list = TOPICS[lang];
    expect(new Set(list.map((t) => t.toLowerCase())).size).toBe(list.length);
    for (const t of list) {
      expect(t.trim()).toBe(t);
      expect(t.length).toBeGreaterThanOrEqual(3);
      expect(t.length).toBeLessThanOrEqual(MAX_TOPIC_CHARS);
    }
  });

  it('includes the original examples', () => {
    expect(TOPICS.en).toEqual(
      expect.arrayContaining([
        'Does size really matter?',
        'How short is too short for a dress?',
        'Are video games just for kids?',
        'Should all our money go to vacations?',
      ]),
    );
    expect(TOPICS['pt-BR']).toContain('Videogame é coisa de criança?');
  });
});

describe('createTopicPicker', () => {
  const list = ['a', 'b', 'c', 'd', 'e'];

  it('suggests every topic once before any repeats', () => {
    const picker = createTopicPicker(list);
    const round = Array.from({ length: list.length }, () => picker.next());
    expect([...round].sort()).toEqual(list);
  });

  it('never suggests the same topic twice in a row, even across rounds', () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picker = createTopicPicker(list, random);
    let previous = '';
    for (let i = 0; i < 200; i++) {
      const next = picker.next();
      expect(next).not.toBe(previous);
      previous = next;
    }
  });

  it('works with a single topic', () => {
    const picker = createTopicPicker(['only']);
    expect([picker.next(), picker.next()]).toEqual(['only', 'only']);
  });
});
