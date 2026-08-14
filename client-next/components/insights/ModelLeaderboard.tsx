'use client';
import { Trophy } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TopicCell } from '../../services/api';

interface Props {
  cells: TopicCell[];
}

const RANK_STYLES = [
  'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'bg-slate-400/15 text-slate-300 border-slate-400/30',
  'bg-orange-600/15 text-orange-400 border-orange-600/30',
];

/**
 * "模型榜单" — top AI models by mention count, filtered from the same
 * category+tag counts that back the Topics map (category === 'model').
 * Ranked by position (like AIHOT's hot-topics rank), not a raw score users
 * would over-read as an absolute metric.
 */
export function ModelLeaderboard({ cells }: Props) {
  const models = cells
    .filter((c) => c.category === 'model')
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  if (models.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">
        暂无数据
      </div>
    );
  }

  const maxCount = models[0].count;

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center gap-1.5 mb-3 text-xs text-[var(--text-muted)]">
        <Trophy className="w-3.5 h-3.5" />
        按近期提及量排名，不代表官方评测结果
      </div>
      <ol className="space-y-1.5">
        {models.map((m, i) => (
          <li key={m.tag} className="flex items-center gap-3">
            <span
              className={cn(
                'shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border',
                i < 3 ? RANK_STYLES[i] : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]',
              )}
            >
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-sm font-medium text-[var(--text-primary)] truncate">{m.tag}</span>
                <span className="text-xs text-[var(--text-muted)] shrink-0">{m.count} 次提及</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-linear-to-r from-[var(--accent-blue)] to-[var(--accent-cyan)]"
                  style={{ width: `${Math.max(4, (m.count / maxCount) * 100)}%` }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
