'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Zap, ShieldAlert, Compass, ExternalLink, Printer } from 'lucide-react';
import { platformRulesApi, type PlatformRule } from '../../services/api';
import { cn } from '../../lib/utils';

const PLATFORM_LABELS: Record<string, string> = {
  twitter: 'X (Twitter)',
};

const CATEGORY_META: Record<PlatformRule['category'], { label: string; icon: ReactNode }> = {
  algorithm: { label: '推荐算法', icon: <Zap className="w-4 h-4 text-amber-400" /> },
  account_health: { label: '账号健康 / 限流红线', icon: <ShieldAlert className="w-4 h-4 text-rose-400" /> },
  aeo_market_gap: { label: '选题发现空白', icon: <Compass className="w-4 h-4 text-teal-400" /> },
};

const TIER_META: Record<PlatformRule['sourceTier'], { label: string; className: string }> = {
  primary: { label: '一级来源', className: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400' },
  secondary: { label: '二级来源', className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
};

function formatUpdatedAt(rules: PlatformRule[]): string | null {
  if (rules.length === 0) return null;
  const latest = Math.max(...rules.map((r) => new Date(r.updatedAt).getTime()));
  if (!Number.isFinite(latest)) return null;
  return new Date(latest).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function PlatformRulesView() {
  const [rules, setRules] = useState<PlatformRule[] | null>(null);

  useEffect(() => {
    platformRulesApi.getAll().then(setRules).catch(() => setRules([]));
  }, []);

  const byPlatform = new Map<string, PlatformRule[]>();
  for (const rule of rules ?? []) {
    const list = byPlatform.get(rule.platform) ?? [];
    list.push(rule);
    byPlatform.set(rule.platform, list);
  }
  const updatedAt = rules ? formatUpdatedAt(rules) : null;

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            <BookOpen className="w-5 h-5 text-lime-400" />
            平台规则
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xl">
            调研整理的参考资料——推荐算法机制、账号健康与限流红线、选题发现工具的市场空白。不做实时抓取，内容会随人工调研更新。
            引用分级：<span className="text-emerald-500 dark:text-emerald-400 font-medium">一级来源</span>可直接指向具体官方文档/代码；
            <span className="text-amber-600 dark:text-amber-400 font-medium">二级来源</span>为可信的社区/实践者提炼内容，标注来源供交叉核对。
          </p>
          {updatedAt && (
            <p className="text-xs text-[var(--text-muted)]/70 mt-1.5">最后更新：{updatedAt}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--card-bg)] text-[var(--text-secondary)] border border-[var(--card-border)] hover:text-[var(--text-primary)] hover:border-[var(--card-border-hover)] transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />
          打印
        </button>
      </div>

      {!rules ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[var(--bg-hover)] animate-pulse" />
          ))}
        </div>
      ) : rules.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">还没有平台规则内容，运行 `npm run db:seed`（server/）导入种子数据。</p>
      ) : (
        Array.from(byPlatform.entries()).map(([platform, platformRules]) => (
          <section key={platform} id={`section-${platform}`} className="space-y-3 print:break-inside-avoid">
            <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
              {PLATFORM_LABELS[platform] ?? platform}
            </h2>
            {platformRules.map((rule) => {
              const tier = TIER_META[rule.sourceTier] ?? TIER_META.secondary;
              return (
                <div
                  key={rule.id}
                  className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-2 print:break-inside-avoid"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {CATEGORY_META[rule.category]?.icon}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {CATEGORY_META[rule.category]?.label ?? rule.category}
                    </span>
                    <span className={cn('text-[10px] px-1.5 py-0.5 rounded-md font-medium', tier.className)}>
                      {tier.label}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{rule.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                    {rule.body}
                  </p>
                  {rule.sourceNote && (
                    rule.sourceUrl ? (
                      <a
                        href={rule.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-[var(--accent-blue)]/80 dark:text-blue-400/80 hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors pt-1 w-fit"
                      >
                        来源：{rule.sourceNote}
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]/70 pt-1">来源：{rule.sourceNote}</p>
                    )
                  )}
                </div>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}
