/** Shared `Hotspot.source` key for a monitored account, e.g. 'twitter_openai'. */
export function monitoredAccountSource(platform: string, handle: string): string {
  return `${platform}_${handle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
}
