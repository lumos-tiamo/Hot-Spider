import { describe, it, expect } from 'vitest';
import { parseMedia } from '../utils/parse-media';

describe('parseMedia', () => {
  it('parses a JSON-stringified media column into an array', () => {
    const row = { id: '1', media: '[{"type":"photo","url":"https://x.com/a.jpg"}]' };
    const result = parseMedia(row);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://x.com/a.jpg' }]);
  });

  it('passes through null/undefined media unchanged', () => {
    expect(parseMedia({ id: '1', media: null }).media).toBeNull();
    expect(parseMedia({ id: '1', media: undefined }).media).toBeUndefined();
  });

  it('falls back to null on invalid JSON instead of throwing', () => {
    const result = parseMedia({ id: '1', media: 'not json' });
    expect(result.media).toBeNull();
  });

  it('preserves every other field on the row unchanged', () => {
    const row = { id: '1', title: 'hello', media: null };
    const result = parseMedia(row);
    expect(result.id).toBe('1');
    expect(result.title).toBe('hello');
  });
});
