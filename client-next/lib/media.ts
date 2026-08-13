/**
 * Routes a photo/video CDN URL through our own backend instead of pointing
 * <img>/<video> straight at it. X's media CDN 403s a browser's own request
 * (cross-origin Referer), and Chromium doesn't honor `referrerpolicy` for
 * `<video>` — see server/src/media/media.service.ts for the proxy itself.
 * Relative on purpose: it rides next.config.ts's `/api/:path*` rewrite to the
 * NestJS backend, and same-origin URLs don't need a next/image remotePattern.
 */
export function streamUrlFor(mediaUrl: string): string {
  return `/api/media/stream?url=${encodeURIComponent(mediaUrl)}`;
}
