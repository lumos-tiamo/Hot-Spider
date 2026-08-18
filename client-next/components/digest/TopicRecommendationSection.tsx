'use client';
import { useEffect, useState } from 'react';
import { Lightbulb, RefreshCw, ExternalLink } from 'lucide-react';
import { topicRecommendationApi } from '../../services/api';
import { getSourceIcon, getSourceLabel } from '../../lib/sourceMeta';
import { Skeleton } from '../common/Loader';
import { cn } from '../../lib/utils';
import type { DailyTopicRecommendation, RecommendedTopic } from '../../types';

function TopicCard({ topic }: { topic: RecommendedTopic }) {
  return (
    <div className="p-4 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] space-y-2.5">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{topic.title}</h3>
      {topic.angle && (
        <p className="text-xs text-[var(--text-muted)]">切入角度：{topic.angle}</p>
      )}
      <div className="px-3 py-2 rounded-xl bg-amber-500/8 border border-amber-500/15">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-500 mb-1">为什么现在值得写</p>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{topic.whyNow}</p>
      </div>
      {topic.evidenceHotspots.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-[var(--text-muted)]">证据：</p>
          {topic.evidenceHotspots.map((h) => (
            <a
              key={h.id}
              href={h.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors group"
            >
              {getSourceIcon(h.source, 'w-3 h-3 shrink-0')}
              <span className="truncate">{h.title}</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          ))}
        </div>
      )}
      {topic.suggestedSources.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {topic.suggestedSources.map((s) => (
            <span key={s} className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              {getSourceLabel(s)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Self-contained — fetches its own DailyTopicRecommendation for `date`
 *  independently of DigestView's news-digest state, since the two are
 *  separate data sources (isViral hotspots vs. isCurated news). */
export function TopicRecommendationSection({ date }: { date: string }) {
  const [rec, setRec] = useState<DailyTopicRecommendation | null | 'loading'>('loading');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    setRec('loading');
    topicRecommendationApi.getByDate(date).then(setRec).catch(() => setRec(null));
  }, [date]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      await topicRecommendationApi.generate(date);
      setRec(await topicRecommendationApi.getByDate(date));
    } catch {
    } finally {
      setGenerating(false);
    }
  }

  const topics = rec !== 'loading' && rec ? rec.data.topics : [];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/10 text-amber-500">
            <Lightbulb className="w-4 h-4" />
          </span>
          <h2 className="font-bold text-[var(--text-primary)] text-base tracking-tight">今日推荐选题</h2>
          {topics.length > 0 && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-[var(--input-bg)] text-[var(--text-muted)]">
              {topics.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--card-bg)] text-[var(--text-secondary)] border border-[var(--card-border)] hover:text-[var(--text-primary)] hover:border-[var(--card-border-hover)] transition-colors disabled:opacity-50"
        >
          <RefreshCw className={cn('w-3 h-3', generating && 'animate-spin')} />
          {generating ? '生成中...' : topics.length > 0 ? '重新生成' : '立即生成'}
        </button>
      </div>

      {rec === 'loading' ? (
        <Skeleton className="h-24" />
      ) : topics.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] py-4 text-center rounded-2xl border border-dashed border-[var(--border-default)]">
          暂无推荐选题，点击"立即生成"从当日爆帖数据中提炼
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {topics.map((t) => (
            <TopicCard key={t.title} topic={t} />
          ))}
        </div>
      )}
    </div>
  );
}
