/**
 * Groups a raw `source` string into a coarser platform bucket for the
 * platform × hour heatmap. rss_openai/rss_anthropic/... are all "RSS" to a
 * viewer asking "when is each platform hottest" — the RSS category split
 * matters for scoring/authority, not for this chart. twitter_<handle>
 * (X-account monitoring) and plain twitter (keyword search) are both just
 * "twitter" here for the same reason.
 */
export function platformBucket(source: string): string {
  if (source.startsWith('rss_')) return 'rss';
  if (source.startsWith('twitter')) return 'twitter';
  if (source.startsWith('reddit_')) return 'reddit';
  return source;
}

export interface HeatmapRow {
  source: string;
  hour: string | null;
  count: bigint;
}

export interface HeatmapCell {
  platform: string;
  hour: number;
  count: number;
}

/** Folds raw per-source SQL rows into per-platform-bucket cells, summing counts that land in the same bucket+hour. */
export function aggregateHeatmapRows(rows: HeatmapRow[]): HeatmapCell[] {
  const totals = new Map<string, HeatmapCell>();

  for (const row of rows) {
    if (row.hour === null) continue;
    const platform = platformBucket(row.source);
    const hour = parseInt(row.hour, 10);
    const key = `${platform}|${hour}`;
    const existing = totals.get(key);
    const count = Number(row.count);
    totals.set(key, existing ? { ...existing, count: existing.count + count } : { platform, hour, count });
  }

  return [...totals.values()];
}
