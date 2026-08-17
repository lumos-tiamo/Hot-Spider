import { describe, it, expect } from 'vitest';
import { MONITORED_ACCOUNTS_FILTER, buildSourceFilter } from '../hotspots/source-filter';

describe('buildSourceFilter', () => {
  it('returns nothing when no source is given', () => {
    const result = buildSourceFilter(undefined, []);
    expect(result.whereSource).toBeUndefined();
    expect(result.andCondition).toBeUndefined();
  });

  it('filters by exact source for a platform with no prefix grouping', () => {
    const result = buildSourceFilter('bilibili', []);
    expect(result.whereSource).toBe('bilibili');
    expect(result.andCondition).toBeUndefined();
  });

  it('builds an OR prefix-match condition for prefix-group platforms like twitter', () => {
    const result = buildSourceFilter('twitter', []);
    expect(result.whereSource).toBeUndefined();
    expect(result.andCondition).toEqual({
      OR: [{ source: 'twitter' }, { source: { startsWith: 'twitter_' } }],
    });
  });

  it('resolves the monitored-accounts sentinel to an exact-match list built from live MonitoredAccount rows', () => {
    const result = buildSourceFilter(MONITORED_ACCOUNTS_FILTER, [
      { platform: 'twitter', handle: 'rektcapital' },
      { platform: 'instagram', handle: 'NASA' },
    ]);
    expect(result.whereSource).toEqual({ in: ['twitter_rektcapital', 'instagram_nasa'] });
    expect(result.andCondition).toBeUndefined();
  });

  it('resolves to an impossible-to-match list (not "show everything") when no accounts are monitored', () => {
    const result = buildSourceFilter(MONITORED_ACCOUNTS_FILTER, []);
    expect(result.whereSource).toEqual({ in: [] });
  });
});
