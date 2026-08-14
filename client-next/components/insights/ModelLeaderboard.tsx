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
 * The AI tags a hotspot category='model' whenever the CONTENT is about
 * models, but the tags themselves are free-form topic keywords, not
 * necessarily model/company names — "Agent", "大模型", "模型发布", "模型评测",
 * "安全" all showed up ranked above actual models (Claude, GPT-5.6) in
 * production. This denylist is a pragmatic filter for the generic terms
 * observed flooding the leaderboard; it'll need occasional additions as new
 * generic topic words show up, same as this codebase's other curated lists
 * (KEYWORD_GROUPS, MONITORABLE_PLATFORMS, etc.) — there's no reliable
 * heuristic (script/capitalization) that separates "a real model or company
 * name" from "a generic AI topic phrase" across both English and Chinese tags.
 */
const NON_MODEL_TERMS = new Set([
  'Agent', 'AI代理', '大模型', '模型发布', '模型评测', '模型', '安全', '开源',
  '推理', '效率', '产品发布', '产品动态', '行业趋势', '行业动态', '多模态',
  '搜索', '本地部署', '可解释性', 'AI', 'AI应用', '智能体',
]);

/**
 * "模型榜单" — top AI models by mention count, filtered from the same
 * category+tag counts that back the Topics map (category === 'model').
 * Ranked by position (like AIHOT's hot-topics rank), not a raw score users
 * would over-read as an absolute metric.
 */
export function ModelLeaderboard({ cells }: Props) {
  const models = cells
    .filter((c) => c.category === 'model' && !NON_MODEL_TERMS.has(c.tag))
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
