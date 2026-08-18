/**
 * Filters monitored accounts down to the ones eligible to poll right now,
 * given a per-account cooldown — protects both TikHub- and twscrape-backed
 * fetch paths uniformly from being hammered too often (the real incident
 * this exists for: a single twscrape account was polled by two independent
 * processes and compounded into genuine Twitter-side rate-limiting).
 */
export function filterAccountsForCooldown<T extends { lastPolledAt: Date | null }>(
  accounts: T[],
  cooldownMinutes: number,
  now: Date = new Date(),
): T[] {
  if (cooldownMinutes <= 0) return accounts;
  const cutoff = new Date(now.getTime() - cooldownMinutes * 60_000);
  return accounts.filter((a) => !a.lastPolledAt || a.lastPolledAt <= cutoff);
}
