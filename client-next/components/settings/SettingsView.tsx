'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Check, Twitter, Plus, Trash2 } from 'lucide-react';
import { settingsApi, twitterScraperApi, type SettingOut, type TwitterScraperAccount } from '../../services/api';
import { cn } from '../../lib/utils';

const PLATFORM_LABELS: Record<string, string> = {
  tikhub_platform_twitter_enabled: 'Twitter / X',
  tikhub_platform_weibo_enabled: '微博',
  tikhub_platform_douyin_enabled: '抖音',
  tikhub_platform_xiaohongshu_enabled: '小红书',
  tikhub_platform_zhihu_enabled: '知乎',
  tikhub_platform_kuaishou_enabled: '快手',
  tikhub_platform_youtube_enabled: 'YouTube',
  tikhub_platform_instagram_enabled: 'Instagram',
  tikhub_platform_wechat_mp_enabled: '微信公众号',
  tikhub_platform_wechat_channels_enabled: '微信视频号',
  tikhub_platform_tiktok_enabled: 'TikTok',
};

export function SettingsView() {
  const [settings, setSettings] = useState<SettingOut[] | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [savedKey, setSavedKey] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const [twitterAccounts, setTwitterAccounts] = useState<TwitterScraperAccount[] | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newAuthToken, setNewAuthToken] = useState('');
  const [newCt0, setNewCt0] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);
  const [addAccountError, setAddAccountError] = useState<string | null>(null);
  const [removingUsername, setRemovingUsername] = useState<string | null>(null);

  useEffect(() => {
    settingsApi.getAll().then(setSettings).catch(() => setSettings([]));
    twitterScraperApi.listAccounts().then((r) => setTwitterAccounts(r.accounts)).catch(() => setTwitterAccounts([]));
  }, []);

  const apiKeySetting = settings?.find((s) => s.key === 'tikhub_api_key');
  const platformToggles = settings?.filter((s) => s.key.startsWith('tikhub_platform_')) ?? [];
  const scraperEnabledSetting = settings?.find((s) => s.key === 'twitter_scraper_enabled');

  async function saveApiKey() {
    if (!apiKeyInput.trim()) return;
    setSavingKey(true);
    setSavedKey(false);
    try {
      const updated = await settingsApi.updateOne('tikhub_api_key', apiKeyInput.trim());
      setSettings((prev) => (prev ? prev.map((s) => (s.key === updated.key ? updated : s)) : prev));
      setApiKeyInput('');
      setSavedKey(true);
      setTimeout(() => setSavedKey(false), 2000);
    } finally {
      setSavingKey(false);
    }
  }

  async function togglePlatform(setting: SettingOut) {
    const nextValue = setting.maskedValue === 'true' ? 'false' : 'true';
    setTogglingKey(setting.key);
    try {
      const updated = await settingsApi.updateOne(setting.key, nextValue);
      setSettings((prev) => (prev ? prev.map((s) => (s.key === updated.key ? updated : s)) : prev));
    } finally {
      setTogglingKey(null);
    }
  }

  async function addTwitterAccount() {
    if (!newUsername.trim() || !newAuthToken.trim() || !newCt0.trim()) return;
    setAddingAccount(true);
    setAddAccountError(null);
    try {
      await twitterScraperApi.addAccount({
        username: newUsername.trim(),
        authToken: newAuthToken.trim(),
        ct0: newCt0.trim(),
      });
      const listResult = await twitterScraperApi.listAccounts();
      setTwitterAccounts(listResult.accounts);
      setNewUsername('');
      setNewAuthToken('');
      setNewCt0('');
    } catch (err) {
      setAddAccountError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAddingAccount(false);
    }
  }

  async function removeTwitterAccount(username: string) {
    setRemovingUsername(username);
    try {
      await twitterScraperApi.removeAccount(username);
      setTwitterAccounts((prev) => (prev ? prev.filter((a) => a.username !== username) : prev));
    } finally {
      setRemovingUsername(null);
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[var(--text-primary)] tracking-tight">
        <KeyRound className="w-5 h-5 text-[var(--accent-blue)] dark:text-blue-400" />
        设置
      </h1>

      <section className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">TikHub API Key</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            用于抓取 Twitter/X 等平台数据。在{' '}
            <a href="https://user.tikhub.io/dashboard/api-marketplace" target="_blank" rel="noreferrer" className="text-[var(--accent-blue)] hover:underline">
              TikHub 控制台
            </a>{' '}
            获取。
          </p>
        </div>

        {!settings ? (
          <div className="h-9 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
        ) : (
          <>
            <div className="text-xs text-[var(--text-muted)]">
              当前状态：
              {apiKeySetting?.isSet ? (
                <span className="text-emerald-500 font-medium"> 已配置 ({apiKeySetting.maskedValue})</span>
              ) : (
                <span className="text-amber-500 font-medium"> 未配置</span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={apiKeySetting?.isSet ? '输入新 Key 以更新…' : '粘贴 TikHub API Key…'}
                aria-label="TikHub API Key"
                disabled={savingKey}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50 transition-colors"
              />
              <button
                type="button"
                onClick={saveApiKey}
                disabled={savingKey || !apiKeyInput.trim()}
                className="px-4 py-2 rounded-xl bg-[var(--accent-blue)]/85 text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[var(--accent-blue)] transition-colors disabled:opacity-50 shrink-0"
              >
                {savingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : savedKey ? <Check className="w-4 h-4" /> : null}
                保存
              </button>
            </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">数据源平台</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">关闭某个平台后，扫描时会跳过它，不消耗 TikHub 调用额度。</p>
        </div>

        {!settings ? (
          <div className="h-9 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {platformToggles.map((setting) => {
              const enabled = setting.maskedValue !== 'false';
              return (
                <div key={setting.key} className="flex items-center justify-between py-2.5">
                  <span className="text-sm text-[var(--text-primary)]">
                    {PLATFORM_LABELS[setting.key] ?? setting.key}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => togglePlatform(setting)}
                    disabled={togglingKey === setting.key}
                    className={cn(
                      'relative w-10 h-5.5 rounded-full transition-colors shrink-0 disabled:opacity-50',
                      enabled ? 'bg-[var(--accent-blue)]' : 'bg-[var(--bg-hover)] border border-[var(--card-border)]',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                        enabled && 'translate-x-4.5',
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Twitter className="w-4 h-4" />
              Twitter 抓取兜底
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              TikHub 额度耗尽或不可用时，自动改用同事贡献的小号抓取时间线，保证 Twitter 监控不中断。
            </p>
          </div>
          {scraperEnabledSetting && (
            <button
              type="button"
              role="switch"
              aria-checked={scraperEnabledSetting.maskedValue === 'true'}
              onClick={() => togglePlatform(scraperEnabledSetting)}
              disabled={togglingKey === scraperEnabledSetting.key}
              className={cn(
                'relative w-10 h-5.5 rounded-full transition-colors shrink-0 disabled:opacity-50',
                scraperEnabledSetting.maskedValue === 'true'
                  ? 'bg-[var(--accent-blue)]'
                  : 'bg-[var(--bg-hover)] border border-[var(--card-border)]',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                  scraperEnabledSetting.maskedValue === 'true' && 'translate-x-4.5',
                )}
              />
            </button>
          )}
        </div>

        {twitterAccounts && twitterAccounts.length > 0 && twitterAccounts.every((a) => !a.active) && (
          <div className="text-xs text-amber-500 font-medium bg-amber-500/10 rounded-lg px-3 py-2">
            账号池里没有任何可用账号——抓取兜底目前无法工作，需要至少一个同事重新提交有效 cookie。
          </div>
        )}

        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="X 用户名"
              disabled={addingAccount}
              className="w-28 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50 transition-colors"
            />
            <input
              type="password"
              value={newAuthToken}
              onChange={(e) => setNewAuthToken(e.target.value)}
              placeholder="auth_token cookie 值"
              disabled={addingAccount}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50 transition-colors"
            />
            <input
              type="password"
              value={newCt0}
              onChange={(e) => setNewCt0(e.target.value)}
              placeholder="ct0 cookie 值"
              disabled={addingAccount}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50 transition-colors"
            />
            <button
              type="button"
              onClick={addTwitterAccount}
              disabled={addingAccount || !newUsername.trim() || !newAuthToken.trim() || !newCt0.trim()}
              className="px-4 py-2 rounded-xl bg-[var(--accent-blue)]/85 text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[var(--accent-blue)] transition-colors disabled:opacity-50 shrink-0"
            >
              {addingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              添加
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            用小号登录 x.com 后，从浏览器 DevTools → Application → Cookies 里复制 auth_token 和 ct0 两个值。同一个用户名重新提交会自动覆盖旧 cookie——小号被封或过期时，重新走一遍这个表单即可修复，不需要单独的"重新激活"操作。
          </p>
          {addAccountError && <p className="text-xs text-red-500">{addAccountError}</p>}
        </div>

        {twitterAccounts === null ? (
          <div className="h-9 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
        ) : twitterAccounts.length > 0 ? (
          <div className="divide-y divide-[var(--border-subtle)]">
            {twitterAccounts.map((account) => (
              <div key={account.username} className="flex items-center justify-between py-2.5 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn('w-2 h-2 rounded-full shrink-0', account.active ? 'bg-emerald-500' : 'bg-red-500')}
                  />
                  <div className="min-w-0">
                    <div className="text-sm text-[var(--text-primary)] truncate">@{account.username}</div>
                    {account.error_msg && (
                      <div className="text-xs text-red-500 truncate" title={account.error_msg}>
                        {account.error_msg}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeTwitterAccount(account.username)}
                  disabled={removingUsername === account.username}
                  aria-label={`移除 @${account.username}`}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 disabled:opacity-50"
                >
                  {removingUsername === account.username ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">还没有人贡献小号，抓取兜底暂时没有可用账号。</p>
        )}
      </section>
    </div>
  );
}
