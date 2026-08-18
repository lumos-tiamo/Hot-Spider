'use client';
import { useEffect, useState } from 'react';
import { Sparkles, RefreshCw, ExternalLink, Loader2, Download } from 'lucide-react';
import { monitoredAccountsApi, type AccountContentProfile, type DistilledPattern, type MonitoredAccount } from '../../services/api';
import { buildContentStrategyFilename, buildSkillMarkdown, downloadTextFile } from '../../lib/exportContentStrategy';
import { cn } from '../../lib/utils';

const MIN_VIRAL_POSTS = 5;

const PATTERN_TYPE_META: Record<'copywriting' | 'operations', { label: string; className: string }> = {
  copywriting: { label: '文案', className: 'bg-violet-400/15 text-violet-400' },
  operations: { label: '运营', className: 'bg-cyan-400/15 text-cyan-400' },
};

function resolvePatternType(p: DistilledPattern): 'copywriting' | 'operations' {
  return p.patternType === 'operations' ? 'operations' : 'copywriting';
}

function parsePatterns(profile: AccountContentProfile | null): DistilledPattern[] {
  if (!profile || profile.status !== 'done') return [];
  try {
    return JSON.parse(profile.patterns) as DistilledPattern[];
  } catch {
    return [];
  }
}

/** Per-account "content strategy" card — lazy-loads on first expand, shows
 *  distilled patterns with clickable evidence, or an appropriate empty state
 *  (below the sample-size floor vs. a failed generation). */
export function ContentProfileCard({ account, onPatternsChanged }: {
  account: MonitoredAccount;
  /** Notifies the parent so HotspotCard's style picker (for this account's own
   *  posts) can offer the newly distilled patterns as quick-fill presets. */
  onPatternsChanged?: (patterns: DistilledPattern[]) => void;
}) {
  const [profile, setProfile] = useState<AccountContentProfile | null | 'loading'>('loading');
  const [distilling, setDistilling] = useState(false);

  useEffect(() => {
    monitoredAccountsApi.getContentProfile(account.id).then(setProfile).catch(() => setProfile(null));
  }, [account.id]);

  useEffect(() => {
    if (profile !== 'loading' && onPatternsChanged) onPatternsChanged(parsePatterns(profile));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  async function handleDistill() {
    setDistilling(true);
    try {
      setProfile(await monitoredAccountsApi.distill(account.id));
    } catch {
    } finally {
      setDistilling(false);
    }
  }

  function handleExport() {
    if (!profile || profile === 'loading' || profile.status !== 'done') return;
    const markdown = buildSkillMarkdown(account, profile, patterns);
    const filename = buildContentStrategyFilename({
      platform: account.platform,
      handle: account.handle,
      domain: profile.domain,
      styleSummary: profile.styleSummary,
      generatedAt: profile.generatedAt,
    });
    downloadTextFile(filename, markdown);
  }

  if (profile === 'loading') {
    return <div className="h-16 rounded-xl bg-[var(--bg-hover)] animate-pulse" />;
  }

  const patterns = parsePatterns(profile);
  const canExport = profile?.status === 'done' && patterns.length > 0;

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          内容策略
        </h4>
        <div className="flex items-center gap-1.5">
          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              title="导出为 SKILL.md"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Download className="w-3 h-3" />
              导出
            </button>
          )}
          <button
            type="button"
            onClick={handleDistill}
            disabled={distilling}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-50"
          >
            {distilling ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            {distilling ? '蒸馏中...' : profile ? '重新蒸馏' : '生成'}
          </button>
        </div>
      </div>

      {!profile ? (
        <p className="text-[11px] text-[var(--text-muted)]">还没有生成过内容策略，点击"生成"从该账号的爆帖历史中提炼。</p>
      ) : profile.status === 'insufficient_data' ? (
        <p className="text-[11px] text-amber-500">
          爆帖数据不足（{profile.sourceCount}/{MIN_VIRAL_POSTS}），继续监控积累更多爆帖后再试。
        </p>
      ) : profile.status === 'failed' ? (
        <p className="text-[11px] text-red-400">蒸馏失败{profile.errorMessage ? `：${profile.errorMessage}` : ''}</p>
      ) : patterns.length === 0 ? (
        <p className="text-[11px] text-[var(--text-muted)]">暂无可用模式</p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-[10px] text-[var(--text-muted)]">基于 {profile.sourceCount} 条爆帖</p>
            {profile.domain && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                领域：{profile.domain}
              </span>
            )}
            {profile.styleSummary && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                风格：{profile.styleSummary}
              </span>
            )}
          </div>
          {patterns.map((p) => {
            const typeMeta = PATTERN_TYPE_META[resolvePatternType(p)];
            return (
              <div key={p.id} className="border-l-2 border-violet-400/30 pl-2.5 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className={cn('text-[9px] px-1 py-0.5 rounded font-medium shrink-0', typeMeta.className)}>
                    {typeMeta.label}
                  </span>
                  <p className="text-xs text-[var(--text-primary)] font-medium">{p.interpretation}</p>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{p.execution}</p>
                {p.boundary && (
                  <p className="text-[10px] text-[var(--text-muted)]">边界：{p.boundary}</p>
                )}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {p.evidenceHotspots.map((h) => (
                    <a
                      key={h.id}
                      href={h.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors max-w-[160px]"
                    >
                      <span className="truncate">{h.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
          <p className="text-[10px] text-[var(--text-muted)]/70 pt-1">
            仅覆盖文案与运营手段——口播稿/配音/BGM 需要视频内容分析能力，暂不支持。
          </p>
        </div>
      )}
    </div>
  );
}
