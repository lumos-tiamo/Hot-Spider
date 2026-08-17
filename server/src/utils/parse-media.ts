/**
 * Parse the JSON-stringified `media` column back into an object array so the
 * frontend doesn't have to JSON.parse it. Mutates a shallow copy. Shared by
 * every endpoint that returns raw Hotspot rows (hotspots, agent, monitored
 * accounts) — was previously duplicated per-file, which is how
 * monitored-accounts's getPosts() ended up shipping the raw JSON string and
 * crashing HotspotMedia's `.map()` once its posts started rendering through
 * the full HotspotCard.
 */
export function parseMedia<T extends { media?: string | null }>(h: T): T & { media?: any[] | null } {
  if (!h.media) return h as any;
  try {
    return { ...h, media: JSON.parse(h.media) };
  } catch {
    return { ...h, media: null };
  }
}
