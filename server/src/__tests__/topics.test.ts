import { describe, it, expect } from 'vitest';
import { aggregateTopicRows } from '../hotspots/topics';

describe('aggregateTopicRows', () => {
  it('counts each tag once per row, grouped by category', () => {
    const rows = [
      { category: 'model', tags: JSON.stringify(['GPT-4', 'OpenAI']) },
      { category: 'model', tags: JSON.stringify(['GPT-4']) },
      { category: 'product', tags: JSON.stringify(['Cursor']) },
    ];
    const result = aggregateTopicRows(rows);

    expect(result).toContainEqual({ category: 'model', tag: 'GPT-4', count: 2 });
    expect(result).toContainEqual({ category: 'model', tag: 'OpenAI', count: 1 });
    expect(result).toContainEqual({ category: 'product', tag: 'Cursor', count: 1 });
  });

  it('skips rows with a null category or tags column', () => {
    const rows = [
      { category: null, tags: JSON.stringify(['x']) },
      { category: 'model', tags: null },
    ];
    expect(aggregateTopicRows(rows)).toEqual([]);
  });

  it('skips rows whose tags column is not valid JSON or not an array', () => {
    const rows = [
      { category: 'model', tags: 'not json' },
      { category: 'model', tags: JSON.stringify({ not: 'an array' }) },
    ];
    expect(aggregateTopicRows(rows)).toEqual([]);
  });

  it('ignores non-string and blank tag entries within an otherwise valid array', () => {
    const rows = [{ category: 'model', tags: JSON.stringify(['GPT-4', '', '   ', 42, null]) }];
    expect(aggregateTopicRows(rows)).toEqual([{ category: 'model', tag: 'GPT-4', count: 1 }]);
  });

  it('trims whitespace so "GPT-4" and " GPT-4 " count as the same tag', () => {
    const rows = [
      { category: 'model', tags: JSON.stringify(['GPT-4']) },
      { category: 'model', tags: JSON.stringify([' GPT-4 ']) },
    ];
    expect(aggregateTopicRows(rows)).toEqual([{ category: 'model', tag: 'GPT-4', count: 2 }]);
  });

  it('caps each category to its top N tags by count', () => {
    const rows = Array.from({ length: 15 }, (_, i) => ({
      category: 'model',
      tags: JSON.stringify([`tag${i}`]),
    }));
    // Give tag0 extra mentions so it's guaranteed to rank inside the cap.
    rows.push({ category: 'model', tags: JSON.stringify(['tag0']) });

    const result = aggregateTopicRows(rows, 12);
    expect(result).toHaveLength(12);
    expect(result.find((r) => r.tag === 'tag0')?.count).toBe(2);
  });
});
