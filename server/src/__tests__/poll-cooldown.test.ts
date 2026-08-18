import { describe, it, expect } from 'vitest';
import { filterAccountsForCooldown } from '../monitored-accounts/poll-cooldown';

describe('filterAccountsForCooldown', () => {
  const now = new Date('2026-08-18T12:00:00Z');

  it('returns every account unfiltered when cooldownMinutes is 0 (disabled)', () => {
    const accounts = [{ id: 'a', lastPolledAt: now }, { id: 'b', lastPolledAt: null }];
    expect(filterAccountsForCooldown(accounts, 0, now)).toEqual(accounts);
  });

  it('excludes an account polled within the cooldown window', () => {
    const accounts = [{ id: 'a', lastPolledAt: new Date('2026-08-18T11:55:00Z') }]; // 5 min ago
    expect(filterAccountsForCooldown(accounts, 10, now)).toEqual([]);
  });

  it('includes an account polled exactly at the cooldown boundary', () => {
    const accounts = [{ id: 'a', lastPolledAt: new Date('2026-08-18T11:50:00Z') }]; // exactly 10 min ago
    expect(filterAccountsForCooldown(accounts, 10, now)).toEqual(accounts);
  });

  it('includes an account polled before the cooldown window', () => {
    const accounts = [{ id: 'a', lastPolledAt: new Date('2026-08-18T11:00:00Z') }]; // 60 min ago
    expect(filterAccountsForCooldown(accounts, 10, now)).toEqual(accounts);
  });

  it('always includes an account that has never been polled (lastPolledAt null)', () => {
    const accounts = [{ id: 'a', lastPolledAt: null }];
    expect(filterAccountsForCooldown(accounts, 999, now)).toEqual(accounts);
  });

  it('filters a mixed batch, keeping only the eligible accounts', () => {
    const accounts = [
      { id: 'fresh', lastPolledAt: new Date('2026-08-18T11:59:00Z') },  // 1 min ago, still cooling down
      { id: 'stale', lastPolledAt: new Date('2026-08-18T10:00:00Z') },  // 2h ago, eligible
      { id: 'never', lastPolledAt: null },                              // eligible
    ];
    const result = filterAccountsForCooldown(accounts, 10, now);
    expect(result.map((a) => a.id).sort()).toEqual(['never', 'stale']);
  });
});
