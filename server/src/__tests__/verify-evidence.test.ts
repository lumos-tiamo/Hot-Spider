import { describe, it, expect } from 'vitest';
import { verifyEvidenceIds } from '../utils/verify-evidence';

describe('verifyEvidenceIds', () => {
  const validIds = new Set(['a', 'b', 'c']);

  it('returns the valid subset when it meets the default minCount of 1', () => {
    expect(verifyEvidenceIds(['a', 'x'], validIds)).toEqual(['a']);
  });

  it('drops ids not present in the valid set (guards against model hallucination)', () => {
    expect(verifyEvidenceIds(['a', 'fake-id', 'b'], validIds)).toEqual(['a', 'b']);
  });

  it('dedupes repeated ids before counting toward minCount', () => {
    expect(verifyEvidenceIds(['a', 'a', 'a'], validIds, 2)).toEqual([]);
  });

  it('returns empty when fewer valid ids remain than minCount requires', () => {
    expect(verifyEvidenceIds(['a', 'fake'], validIds, 2)).toEqual([]);
  });

  it('returns the valid subset when it meets a higher minCount', () => {
    expect(verifyEvidenceIds(['a', 'b', 'fake'], validIds, 2)).toEqual(['a', 'b']);
  });

  it('returns empty for a non-array input instead of throwing', () => {
    expect(verifyEvidenceIds(undefined, validIds)).toEqual([]);
    expect(verifyEvidenceIds('not-an-array', validIds)).toEqual([]);
  });

  it('ignores non-string entries in the claimed array', () => {
    expect(verifyEvidenceIds(['a', 123, null, 'b'], validIds)).toEqual(['a', 'b']);
  });
});
