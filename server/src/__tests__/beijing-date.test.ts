import { describe, it, expect } from 'vitest';
import { shiftDate } from '../digest/beijing-date';

describe('shiftDate', () => {
  it('shifts a date backward by the given number of days', () => {
    expect(shiftDate('2026-08-18', -1)).toBe('2026-08-17');
  });

  it('shifts a date forward by the given number of days', () => {
    expect(shiftDate('2026-08-18', 1)).toBe('2026-08-19');
  });

  it('handles a zero offset as a no-op', () => {
    expect(shiftDate('2026-08-18', 0)).toBe('2026-08-18');
  });

  it('crosses a month boundary correctly', () => {
    expect(shiftDate('2026-09-01', -1)).toBe('2026-08-31');
  });

  it('crosses a year boundary correctly', () => {
    expect(shiftDate('2026-01-01', -1)).toBe('2025-12-31');
  });
});
