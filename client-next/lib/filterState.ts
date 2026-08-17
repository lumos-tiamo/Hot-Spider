/** Filter & sort state shared between FilterSortBar and its consumers. */

/**
 * Sentinel matching server/src/hotspots/source-filter.ts's
 * MONITORED_ACCOUNTS_FILTER — not a real Hotspot.source value. Resolved
 * server-side against the live MonitoredAccount table (a plain prefix match
 * can't tell "my monitored account" apart from the static X_ACCOUNTS list or
 * RSS/Reddit sources, which share the same platform_handle source shape).
 * Lives here (not SourceTabs/FilterSortBar) because it's a `source` filter
 * value, not a platform — it applies across whatever platforms have
 * monitored accounts today or in the future, not just Twitter.
 */
export const MONITORED_ACCOUNTS_SOURCE = '__monitored_accounts__';

export interface FilterState {
  source: string;
  importance: string;
  keywordId: string;
  timeRange: string;
  isReal: string;
  isViral: string;
  sortBy: string;
  sortOrder: string;
}

export const defaultFilterState: FilterState = {
  source: '',
  importance: '',
  keywordId: '',
  timeRange: '',
  isReal: '',
  isViral: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};
