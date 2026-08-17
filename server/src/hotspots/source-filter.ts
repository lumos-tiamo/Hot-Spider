import { monitoredAccountSource } from '../monitored-accounts/source-key';

/**
 * Sentinel `source` value for "only content from my monitored accounts,
 * across every platform" — not a real Hotspot.source value itself. Handles
 * with the same shape (platform_handle) are also produced by
 * hotspot.scheduler.ts's static X_ACCOUNTS list and by RSS/Reddit sources,
 * so a plain prefix match can't tell "my monitored account" apart from
 * those — this resolves against the live MonitoredAccount table instead.
 */
export const MONITORED_ACCOUNTS_FILTER = '__monitored_accounts__';

const PREFIX_GROUP_SOURCES = new Set(['twitter', 'instagram', 'xiaohongshu', 'tiktok', 'wechat_mp', 'wechat_channels', 'reddit']);

export interface SourceFilterResult {
  /** Value (or Prisma `{in:[...]}` filter) to assign directly to where.source. */
  whereSource?: string | { in: string[] };
  /** OR-condition to push into where.AND instead, when whereSource can't express it alone. */
  andCondition?: { OR: Array<{ source: string } | { source: { startsWith: string } }> };
}

/**
 * Decides how a `source` filter value (from HotspotFilterQuery) should be
 * applied to a Hotspot findMany where-clause. Pulled out of
 * HotspotsService.findAll() so this branching — the only source-filter logic
 * that has more than one way to go wrong — is unit-testable without an
 * end-to-end Prisma mock of the rest of that (much larger) method.
 */
export function buildSourceFilter(
  source: string | undefined,
  monitoredAccounts: Array<{ platform: string; handle: string }>,
): SourceFilterResult {
  if (!source) return {};

  if (source === MONITORED_ACCOUNTS_FILTER) {
    return { whereSource: { in: monitoredAccounts.map((m) => monitoredAccountSource(m.platform, m.handle)) } };
  }

  if (PREFIX_GROUP_SOURCES.has(source)) {
    return { andCondition: { OR: [{ source }, { source: { startsWith: `${source}_` } }] } };
  }

  return { whereSource: source };
}
