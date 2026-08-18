/**
 * Code-computed "operational tactics" signals for AccountDistillationService —
 * posting-time clustering and video-vs-text virality correlation, derived
 * directly from timestamps/media already on hand (no audio/video content
 * analysis — this project has no transcription or frame-analysis pipeline).
 * Feeding these as pre-computed numbers into the prompt (rather than asking
 * the model to eyeball a post list and guess) means the "operations" pattern
 * type is backed by a stat the model can't fabricate, same spirit as
 * verifyEvidenceIds for the copywriting patterns.
 */

const MIN_PEAK_HOUR_POSTS = 3;
const MIN_CONTRAST_SAMPLE = 3;

export interface OperationalStats {
  peakHourUTC: number | null;
  peakHourPostCount: number;
  totalViralCount: number;
  videoViralRate: number | null;
  videoContrastRate: number | null;
}

function hasVideo(mediaJson: string | null): boolean {
  if (!mediaJson) return false;
  try {
    const media = JSON.parse(mediaJson);
    return Array.isArray(media) && media.some((m) => m?.type === 'video');
  } catch {
    return false;
  }
}

export function computeOperationalStats(
  viralPosts: Array<{ publishedAt: Date | null; media: string | null }>,
  contrastPosts: Array<{ media: string | null }>,
): OperationalStats {
  const hourCounts = new Map<number, number>();
  for (const p of viralPosts) {
    if (!p.publishedAt) continue;
    const hour = p.publishedAt.getUTCHours();
    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
  }
  let peakHourUTC: number | null = null;
  let peakHourPostCount = 0;
  for (const [hour, count] of hourCounts) {
    if (count > peakHourPostCount) {
      peakHourUTC = hour;
      peakHourPostCount = count;
    }
  }
  if (peakHourPostCount < MIN_PEAK_HOUR_POSTS) {
    peakHourUTC = null;
    peakHourPostCount = 0;
  }

  const videoViralRate = viralPosts.length > 0
    ? Math.round((viralPosts.filter((p) => hasVideo(p.media)).length / viralPosts.length) * 100)
    : null;

  const videoContrastRate = contrastPosts.length >= MIN_CONTRAST_SAMPLE
    ? Math.round((contrastPosts.filter((p) => hasVideo(p.media)).length / contrastPosts.length) * 100)
    : null;

  return {
    peakHourUTC,
    peakHourPostCount,
    totalViralCount: viralPosts.length,
    videoViralRate,
    videoContrastRate,
  };
}

/** Renders the stats as a Chinese text block for the distillation prompt, or
 *  null when nothing meaningful cleared the minimum-sample thresholds above —
 *  callers should skip asking for an "operations" pattern in that case. */
export function formatOperationalStats(stats: OperationalStats): string | null {
  const lines: string[] = [];
  if (stats.peakHourUTC !== null) {
    lines.push(`发布时间规律：爆帖最集中出现在 UTC ${stats.peakHourUTC} 点（${stats.peakHourPostCount}/${stats.totalViralCount} 条爆帖）`);
  }
  if (stats.videoViralRate !== null) {
    const compare = stats.videoContrastRate !== null
      ? `，作为对照的普通帖中带视频的比例是 ${stats.videoContrastRate}%`
      : '';
    lines.push(`媒体类型：爆帖中 ${stats.videoViralRate}% 带视频${compare}`);
  }
  return lines.length > 0 ? lines.join('\n') : null;
}
