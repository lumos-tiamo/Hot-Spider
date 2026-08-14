'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Check, Users, Trash2, Plus } from 'lucide-react';
import { settingsApi, monitoredAccountsApi, type SettingOut, type MonitoredAccount } from '../../services/api';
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
};

const MONITORABLE_PLATFORMS: { value: string; label: string; handleHint: string }[] = [
  { value: 'instagram', label: 'Instagram', handleHint: '用户名（不含 @）,例如 nasa' },
  { value: 'wechat_mp', label: '微信公众号', handleHint: 'gh_ 开头的账号 ID（在文章链接/后台可查）' },
  { value: 'wechat_channels', label: '微信视频号', handleHint: 'v2_...@finder 格式的 finder ID' },
];

export function SettingsView() {
  const [settings, setSettings] = useState<SettingOut[] | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [savedKey, setSavedKey] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const [accounts, setAccounts] = useState<MonitoredAccount[] | null>(null);
  const [newPlatform, setNewPlatform] = useState(MONITORABLE_PLATFORMS[0].value);
  const [newHandle, setNewHandle] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);
  const [addAccountError, setAddAccountError] = useState<string | null>(null);

  useEffect(() => {
    settingsApi.getAll().then(setSettings).catch(() => setSettings([]));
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
      });
      setAccounts((prev) => (prev ? [created, ...prev] : [created]));
      setNewHandle('');
      setNewLabel('');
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

  const apiKeySetting = settings?.find((s) => s.key === 'tikhub_api_key');
  const platformToggles = settings?.filter((s) => s.key.startsWith('tikhub_platform_')) ?? [];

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
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
            <Users className="w-4 h-4" />
            监控账号
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            没有关键词搜索接口的平台（Instagram 账号模式、微信公众号/视频号），在这里直接添加要监控的账号,下一轮扫描自动生效。
          </p>
        </div>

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
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50"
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

        {!accounts ? (
          <div className="h-9 rounded-lg bg-[var(--bg-hover)] animate-pulse" />
        ) : accounts.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-2">还没有监控任何账号。</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between py-2.5 gap-2">
                <div className="min-w-0">
                  <div className="text-sm text-[var(--text-primary)] truncate">
                    {MONITORABLE_PLATFORMS.find((p) => p.value === account.platform)?.label ?? account.platform}
                    {account.label ? ` · ${account.label}` : ''}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate">{account.handle}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
