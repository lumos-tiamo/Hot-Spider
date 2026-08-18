/**
 * Shared Beijing-calendar-day helpers — extracted from DigestService (used
 * there and by TopicRecommendationService, both "generate an artifact for
 * yesterday's Beijing day" crons). Kept as pure functions in one place since
 * the UTC-midnight parsing here previously caused a real off-by-one bug when
 * duplicated informally.
 */

export function getBeijingDate(offsetDays = 0): string {
  const now = new Date();
  const beijing = new Date(now.getTime() + 8 * 60 * 60 * 1000 + offsetDays * 86400000);
  return beijing.toISOString().slice(0, 10);
}

/** Add `offsetDays` to a YYYY-MM-DD calendar date string. Parsed as UTC
 *  midnight so getUTCDate()/toISOString() operate on the same calendar date
 *  as the input — a +08:00 offset here would shift the UTC instant back to
 *  the previous day, making the result off by one. */
export function shiftDate(date: string, offsetDays: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
