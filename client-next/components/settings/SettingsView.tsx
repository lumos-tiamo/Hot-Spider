'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Check } from 'lucide-react';
import { settingsApi, type SettingOut } from '../../services/api';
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

  useEffect(() => {
    settingsApi.getAll().then(setSettings).catch(() => setSettings([]));
  }, []);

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
    </div>
  );
}
