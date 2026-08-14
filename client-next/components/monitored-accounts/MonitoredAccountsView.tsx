'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Loader2, Plus, Trash2, RefreshCw, Flame, ChevronDown, ChevronUp, History } from 'lucide-react';
import { monitoredAccountsApi, type MonitoredAccount } from '../../services/api';
import type { Hotspot } from '../../types';
import { getSourceIcon } from '../../lib/sourceMeta';
import { relativeTime } from '../../utils/relativeTime';
import { cn } from '../../lib/utils';

const MONITORABLE_PLATFORMS: { value: string; label: string; handleHint: string }[] = [
  { value: 'twitter', label: 'X (Twitter)', handleHint: '用户名（不含 @）,例如 openai' },
  { value: 'instagram', label: 'Instagram', handleHint: '用户名（不含 @）,例如 nasa' },
  { value: 'xiaohongshu', label: '小红书', handleHint: '数字用户 ID（在个人主页链接里可查）' },
  { value: 'tiktok', label: 'TikTok', handleHint: '主页链接（如 https://www.tiktok.com/@xxx）或 secUid' },
  { value: 'wechat_mp', label: '微信公众号', handleHint: 'gh_ 开头的账号 ID（在文章链接/后台可查）' },
  { value: 'wechat_channels', label: '微信视频号', handleHint: 'v2_...@finder 格式的 finder ID' },
];

const VIRAL_REASON_LABEL: Record<string, string> = {
  relative_threshold: '互动量远超该账号近期平均水平',
  top_n: '本轮抓取中互动量排名靠前',
  both: '互动量远超平均水平且排名靠前',
};

export function MonitoredAccountsView() {
  const [accounts, setAccounts] = useState<MonitoredAccount[] | null>(null);
  const [newPlatform, setNewPlatform] = useState(MONITORABLE_PLATFORMS[0].value);
  const [newHandle, setNewHandle] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newMultiplier, setNewMultiplier] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);
  const [addAccountError, setAddAccountError] = useState<string | null>(null);

  const [pollingId, setPollingId] = useState<string | null>(null);
  const [pollResult, setPollResult] = useState<{ id: string; created: number; viralCount: number } | null>(null);
  const [backfillingId, setBackfillingId] = useState<string | null>(null);
  const [backfillResult, setBackfillResult] = useState<{ id: string; created: number; viralCount: number; pagesFetched: number } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [posts, setPosts] = useState<Record<string, Hotspot[] | 'loading' | 'error'>>({});
  const [editingMultiplierId, setEditingMultiplierId] = useState<string | null>(null);
  const [multiplierDraft, setMultiplierDraft] = useState('');

  useEffect(() => {
    monitoredAccountsApi.getAll().then(setAccounts).catch(() => setAccounts([]));
  }, []);

  async function addAccount() {
    if (!newHandle.trim()) return;
    setAddingAccount(true);
    setAddAccountError(null);
    try {
      const created = await monitoredAccountsApi.create({
        platform: newPlatform,
        handle: newHandle.trim(),
        label: newLabel.trim() || undefined,
        viralMultiplierOverride: newMultiplier.trim() ? Number(newMultiplier) : null,
      });
      setAccounts((prev) => (prev ? [created, ...prev] : [created]));
      setNewHandle('');
      setNewLabel('');
      setNewMultiplier('');
    } catch (err) {
      setAddAccountError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAddingAccount(false);
    }
  }

  async function toggleAccount(account: MonitoredAccount) {
    const updated = await monitoredAccountsApi.toggle(account.id);
    setAccounts((prev) => (prev ? prev.map((a) => (a.id === updated.id ? updated : a)) : prev));
  }

  async function removeAccount(id: string) {
    await monitoredAccountsApi.delete(id);
    setAccounts((prev) => (prev ? prev.filter((a) => a.id !== id) : prev));
  }

  async function saveMultiplier(id: string) {
    const value = multiplierDraft.trim() ? Number(multiplierDraft) : null;
    const updated = await monitoredAccountsApi.update(id, { viralMultiplierOverride: value });
    setAccounts((prev) => (prev ? prev.map((a) => (a.id === updated.id ? updated : a)) : prev));
    setEditingMultiplierId(null);
  }

  async function pollNow(id: string) {
    setPollingId(id);
    setPollResult(null);
    try {
      const result = await monitoredAccountsApi.pollNow(id);
      setPollResult({ id, ...result });
      // Refresh the inline feed if it's already open for this account.
      if (expandedId === id) await loadPosts(id);
    } catch (err) {
      setPollResult({ id, created: 0, viralCount: 0 });
    } finally {
      setPollingId(null);
    }
  }

  async function backfillHistory(id: string) {
    setBackfillingId(id);
    setBackfillResult(null);
    try {
      const result = await monitoredAccountsApi.backfillHistory(id);
      setBackfillResult({ id, ...result });
      if (expandedId === id) await loadPosts(id);
    } catch (err) {
      setBackfillResult({ id, created: 0, viralCount: 0, pagesFetched: 0 });
    } finally {
      setBackfillingId(null);
    }
  }

  async function loadPosts(id: string) {
    setPosts((prev) => ({ ...prev, [id]: 'loading' }));
    try {
      const rows = await monitoredAccountsApi.getPosts(id);
      setPosts((prev) => ({ ...prev, [id]: rows }));
    } catch {
      setPosts((prev) => ({ ...prev, [id]: 'error' }));
    }
  }

  function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (!posts[id]) loadPosts(id);
  }

  const grouped = accounts
    ? MONITORABLE_PLATFORMS.map((p) => ({
        ...p,
        accounts: accounts.filter((a) => a.platform === p.value),
      })).filter((g) => g.accounts.length > 0)
    : [];

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          <Users className="w-5 h-5 text-[var(--accent-blue)] dark:text-blue-400" />
          监控账号
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          添加你自己关注的大V账号，只看这些账号的动态，不混入全网资讯。支持自定义爆帖倍率、立即轮询、历史回溯、查看该账号最近抓取到的内容。
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">添加账号</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={newPlatform}
            onChange={(e) => setNewPlatform(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] focus:outline-none focus:border-blue-500/50"
          >
            {MONITORABLE_PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder={MONITORABLE_PLATFORMS.find((p) => p.value === newPlatform)?.handleHint}
            aria-label="账号 ID"
            disabled={addingAccount}
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50"
          />
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="备注名（可选）"
            aria-label="备注名"
            disabled={addingAccount}
            className="w-32 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50"
          />
          <input
            type="number"
            step="0.5"
            min="1"
            value={newMultiplier}
            onChange={(e) => setNewMultiplier(e.target.value)}
            placeholder="爆帖倍率（可选，默认 5x）"
            aria-label="爆帖倍率"
            disabled={addingAccount}
            className="w-40 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50"
          />
          <button
            type="button"
            onClick={addAccount}
            disabled={addingAccount || !newHandle.trim()}
            className="px-3 py-2 rounded-xl bg-[var(--accent-blue)]/85 text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[var(--accent-blue)] transition-colors disabled:opacity-50 shrink-0"
          >
            {addingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            添加
          </button>
        </div>
        {addAccountError && <p className="text-xs text-red-400">{addAccountError}</p>}
      </section>

      <section className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">已监控账号</h2>

        {!accounts ? (
          <div className="h-9 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
        ) : accounts.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-2">还没有监控任何账号。</p>
        ) : (
          <div className="space-y-4">
            {grouped.map((group) => (
              <div key={group.value}>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1.5">
                  {getSourceIcon(group.value, 'w-3.5 h-3.5')}
                  {group.label}
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {group.accounts.map((account) => {
                    const postsState = posts[account.id];
                    const isExpanded = expandedId === account.id;
                    return (
                      <div key={account.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleExpand(account.id)}
                            className="min-w-0 flex items-center gap-1.5 text-left"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="text-sm text-[var(--text-primary)] truncate">
                                {account.label || account.handle}
                              </div>
                              {account.label && (
                                <div className="text-xs text-[var(--text-muted)] truncate">{account.handle}</div>
                              )}
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {editingMultiplierId === account.id ? (
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                autoFocus
                                value={multiplierDraft}
                                onChange={(e) => setMultiplierDraft(e.target.value)}
                                onBlur={() => saveMultiplier(account.id)}
                                onKeyDown={(e) => e.key === 'Enter' && saveMultiplier(account.id)}
                                placeholder="5"
                                aria-label="爆帖倍率"
                                className="w-16 px-1.5 py-1 rounded-md text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] focus:outline-none focus:border-blue-500/50"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMultiplierId(account.id);
                                  setMultiplierDraft(account.viralMultiplierOverride?.toString() ?? '');
                                }}
                                title="爆帖倍率（相对该账号自身历史均值），点击编辑"
                                className="flex items-center gap-1 px-1.5 py-1 rounded-md text-xs text-[var(--text-muted)] hover:text-orange-400 hover:bg-orange-400/10 transition-colors"
                              >
                                <Flame className="w-3 h-3" />
                                {account.viralMultiplierOverride ?? '5'}x
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => pollNow(account.id)}
                              disabled={pollingId === account.id}
                              title="立即轮询"
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-blue)] hover:bg-[var(--accent-blue)]/10 transition-colors disabled:opacity-50"
                            >
                              {pollingId === account.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => backfillHistory(account.id)}
                              disabled={backfillingId === account.id}
                              title="历史回溯（拉取该账号更早的历史动态）"
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-purple-400 hover:bg-purple-400/10 transition-colors disabled:opacity-50"
                            >
                              {backfillingId === account.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <History className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={account.isActive}
                              onClick={() => toggleAccount(account)}
                              className={cn(
                                'relative w-10 h-5.5 rounded-full transition-colors shrink-0',
                                account.isActive ? 'bg-[var(--accent-blue)]' : 'bg-[var(--bg-hover)] border border-[var(--card-border)]',
                              )}
                            >
                              <span
                                className={cn(
                                  'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                                  account.isActive && 'translate-x-4.5',
                                )}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeAccount(account.id)}
                              aria-label="删除账号"
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-400/10 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {pollResult?.id === account.id && (
                          <p className="text-xs text-[var(--text-muted)] mt-1 ml-5">
                            {pollResult.created > 0
                              ? `本次新抓到 ${pollResult.created} 条${pollResult.viralCount > 0 ? `，${pollResult.viralCount} 条被标记为爆帖` : ''}`
                              : '本次没有新内容'}
                          </p>
                        )}

                        {backfillResult?.id === account.id && (
                          <p className="text-xs text-[var(--text-muted)] mt-1 ml-5">
                            {backfillResult.pagesFetched === 0
                              ? '历史回溯失败，请稍后重试'
                              : backfillResult.created > 0
                                ? `历史回溯了 ${backfillResult.pagesFetched} 页，新增 ${backfillResult.created} 条${backfillResult.viralCount > 0 ? `，${backfillResult.viralCount} 条被标记为爆帖` : ''}`
                                : `历史回溯了 ${backfillResult.pagesFetched} 页，没有新内容（可能已经全部抓取过）`}
                          </p>
                        )}

                        {isExpanded && (
                          <div className="ml-5 mt-2 space-y-1.5">
                            {postsState === 'loading' ? (
                              <div className="h-16 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
                            ) : postsState === 'error' ? (
                              <p className="text-xs text-red-400">加载动态失败</p>
                            ) : !postsState || postsState.length === 0 ? (
                              <p className="text-xs text-[var(--text-muted)]">还没有抓取到内容，试试「立即轮询」</p>
                            ) : (
                              postsState.map((post) => (
                                <Link
                                  key={post.id}
                                  href={post.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block px-3 py-2 rounded-lg bg-[var(--bg-hover)]/50 hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                  <div className="flex items-start gap-1.5">
                                    {post.isViral && (
                                      <span
                                        title={post.viralReason ? VIRAL_REASON_LABEL[post.viralReason] : '爆帖'}
                                        className="shrink-0 mt-0.5"
                                      >
                                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                                      </span>
                                    )}
                                    <p className="text-sm text-[var(--text-primary)] line-clamp-2">{post.title}</p>
                                  </div>
                                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-1">
                                    {post.publishedAt && <span>{relativeTime(post.publishedAt)}</span>}
                                    {typeof post.likeCount === 'number' && <span>♥ {post.likeCount}</span>}
                                    {typeof post.retweetCount === 'number' && post.retweetCount > 0 && (
                                      <span>↺ {post.retweetCount}</span>
                                    )}
                                  </div>
                                </Link>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
