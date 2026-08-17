import { describe, it, expect } from 'vitest';
import { buildMonitoredAccountScoring } from '../monitored-accounts/monitored-account-scoring';
import { computeClusterKey } from '../utils/title-cluster';

describe('buildMonitoredAccountScoring', () => {
  it('always passes the ingest quality floor without calling any AI scoring', () => {
    const result = buildMonitoredAccountScoring('Bitcoin breaks above key resistance level');
    expect(result.qualityScore).toBeGreaterThanOrEqual(60);
  });

  it('keeps isCurated false so monitored-account content never leaks into 精选, regardless of source topic', () => {
    const result = buildMonitoredAccountScoring('Bitcoin breaks above key resistance level');
    expect(result.isCurated).toBe(false);
  });

  it('computes a real clusterKey from the title, so cross-source event clustering still works', () => {
    const title = 'Bitcoin breaks above key resistance level';
    const result = buildMonitoredAccountScoring(title);
    expect(result.clusterKey).toBe(computeClusterKey(title));
  });

  it('returns a valid importance level and non-crashing defaults for the AI-derived fields', () => {
    const result = buildMonitoredAccountScoring('Some post');
    expect(['low', 'medium', 'high', 'urgent']).toContain(result.importance);
    expect(result.tags).toEqual([]);
    expect(typeof result.category).toBe('string');
    expect(typeof result.region).toBe('string');
  });
});
