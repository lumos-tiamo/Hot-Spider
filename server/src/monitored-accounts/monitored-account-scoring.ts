import { computeClusterKey } from '../utils/title-cluster';
import type { ScoringResult } from '../services/scoring.service';

/** Flat pass-through score — see buildMonitoredAccountScoring's doc comment for why. */
const MONITORED_ACCOUNT_QUALITY_SCORE = 75;

/**
 * Monitored-account content skips ScoringService.score() entirely, rather
 * than reusing the keyword-search/RSS pipeline's AI scoring. That pipeline's
 * prompts are written to judge "is this AI-industry news" — including a
 * heavily-weighted relevToAi dimension and a pre-filter that zeroes out
 * anything not AI-related — and would score a crypto/finance influencer's
 * tweet near zero regardless of how substantial the post actually is. You
 * already chose to watch this specific account; re-litigating "is this
 * AI-relevant" doesn't make sense for content you deliberately opted into.
 *
 * isCurated stays false so this content doesn't leak into 精选 (curated),
 * which is meant for the AI-scored pipeline — the flat qualityScore above
 * the ingest floor (see monitored-accounts.service.ts's `continue` gate) is
 * what actually lets it through, not curation status.
 */
export function buildMonitoredAccountScoring(title: string): ScoringResult {
  return {
    relevToAi: 0,
    novelty: 0,
    audience: 0,
    quality: 0,
    importance: 'medium',
    summary: '',
    tags: [],
    qualityScore: MONITORED_ACCOUNT_QUALITY_SCORE,
    isCurated: false,
    clusterKey: computeClusterKey(title),
    category: 'community',
    region: 'international',
  };
}
