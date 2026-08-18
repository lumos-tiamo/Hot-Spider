'use client';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { m, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, Flame, Zap, TrendingUp,
  Eye, Activity, Clock, Target, MessageCircle, Repeat2, Quote, User,
  ShieldAlert, ChevronDown, ChevronUp, ThermometerSun, FileText,
  Sparkles, Wand2, Loader2, GitBranch, RefreshCw, History,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { getSourceIcon, getSourceLabel } from '../../lib/sourceMeta';
import { relativeTime, formatDateTime } from '../../utils/relativeTime';
import { HotspotMedia } from './HotspotMedia';
import { hotspotsApi, type HotspotRewriteEntry } from '../../services/api';
import type { Hotspot } from '../../types';

const VIRAL_REASON_LABEL: Record<string, string> = {
  relative_threshold: '互动量远超该账号近期平均水平',
  top_n: '本轮抓取中互动量排名靠前',
  both: '互动量远超平均水平且排名靠前',
};

/**
 * Quick-fill buttons for the style override input — ported verbatim from
 * X-Spider's frontend/src/constants.ts STYLE_PRESETS. There's no backend
 * concept of "styles"; these just pre-fill the same free-text field the API
 * already accepts (RewriteService.rewrite()'s `style` param).
 */
const STYLE_PRESETS = [
  { label: '幽默吐槽', value: '用幽默、带梗的语气吐槽这件事，像朋友之间调侃一样自然' },
  { label: '悬念反转', value: '先抛出悬念和冲突，吊住读者胃口，最后再揭晓关键信息，制造反转感' },
  { label: '专业犀利', value: '用专业分析师的口吻，从数据和逻辑角度解读，语言精炼、有判断力' },
  { label: '争议挑衅', value: '语气更犀利、带争议性，敢下结论、敢引发讨论，避免和稀泥式的中立表达' },
  { label: '极简有力', value: '极度精简，一两句话讲完重点，去掉所有修饰性文字' },
];

const LANGUAGE_OPTIONS = ['简体中文', '繁體中文', 'English'];
const CUSTOM_LANGUAGE_OPTION = '自定义';

/** Compute aggregate heat score (normalised 0-100) */
function calcHeatScore(h: Hotspot): number {
  const likes = h.likeCount ?? 0;
  const retweets = h.retweetCount ?? 0;
  const replies = h.replyCount ?? 0;
  const comments = h.commentCount ?? 0;
  const quotes = h.quoteCount ?? 0;
  const views = h.viewCount ?? 0;
  const raw = likes * 2 + retweets * 3 + replies * 1.5 + comments * 1.5 + quotes * 2 + views / 100;
  if (raw <= 0) return 0;
  return Math.min(100, Math.round(Math.log10(raw + 1) * 25));
}

function getHeatLevel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: '爆', color: 'text-red-400' };
  if (score >= 60) return { label: '热', color: 'text-orange-400' };
  if (score >= 40) return { label: '温', color: 'text-amber-400' };
  if (score >= 20) return { label: '凉', color: 'text-blue-400' };
  return { label: '冷', color: 'text-slate-500' };
}

function getImportanceIcon(importance: string) {
  switch (importance) {
    case 'urgent': return <AlertTriangle className="w-4 h-4" />;
    case 'high': return <Flame className="w-4 h-4" />;
    case 'medium': return <Zap className="w-4 h-4" />;
    default: return <TrendingUp className="w-4 h-4" />;
  }
}

interface HotspotCardProps {
  hotspot: Hotspot;
  index?: number;
  /** Pre-expanded reason ids set from parent */
  expandedReasons?: Set<string>;
  expandedContents?: Set<string>;
  onToggleReason?: (id: string) => void;
  onToggleContent?: (id: string) => void;
  /** Skip the mount fade-in (used on list refreshes so the list doesn't re-flash) */
  disableEntrance?: boolean;
  /** Distilled per-account content-strategy patterns (see ContentProfileCard) —
   *  offered as extra style quick-fill buttons alongside the 5 generic presets,
   *  when this card is rendered inside that account's own post list. */
  accountPatterns?: { label: string; value: string }[];
}

export function HotspotCard({
  hotspot,
  index = 0,
  expandedReasons,
  expandedContents,
  onToggleReason,
  onToggleContent,
  disableEntrance = false,
  accountPatterns,
}: HotspotCardProps) {
  // Local state fallback when parent doesn't manage expansion
  const [localReasonOpen, setLocalReasonOpen] = useState(false);
  const [localContentOpen, setLocalContentOpen] = useState(false);
  const [rewriteOpen, setRewriteOpen] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewritten, setRewritten] = useState<{ content: string | null; status: string | null }>({
    content: hotspot.rewrittenContent ?? null,
    status: hotspot.rewriteStatus ?? null,
  });
  const [styleInput, setStyleInput] = useState('');
  const [language, setLanguage] = useState(LANGUAGE_OPTIONS[0]);
  const [customLanguage, setCustomLanguage] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<HotspotRewriteEntry[] | null>(null);

  async function handleRewrite() {
    setRewriteOpen(true);
    if (rewritten.content || isRewriting) return;
    setIsRewriting(true);
    try {
      const updated = await hotspotsApi.rewrite(hotspot.id);
      setRewritten({ content: updated.rewrittenContent ?? null, status: updated.rewriteStatus ?? null });
    } catch {
      setRewritten({ content: null, status: 'failed' });
    } finally {
      setIsRewriting(false);
    }
  }

  async function triggerRewrite() {
    if (isRewriting) return;
    setIsRewriting(true);
    try {
      const resolvedLanguage = language === CUSTOM_LANGUAGE_OPTION ? customLanguage : language;
      const updated = await hotspotsApi.rewrite(hotspot.id, {
        style: styleInput.trim() || undefined,
        targetLanguage: resolvedLanguage.trim() || undefined,
      });
      setRewritten({ content: updated.rewrittenContent ?? null, status: updated.rewriteStatus ?? null });
    } catch {
      setRewritten({ content: null, status: 'failed' });
    } finally {
      setIsRewriting(false);
    }
  }

  async function toggleHistory() {
    setHistoryOpen((open) => !open);
    if (history || historyLoading) return;
    setHistoryLoading(true);
    try {
      setHistory(await hotspotsApi.getRewrites(hotspot.id));
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  const reasonOpen = expandedReasons ? expandedReasons.has(hotspot.id) : localReasonOpen;
  const contentOpen = expandedContents ? expandedContents.has(hotspot.id) : localContentOpen;

  const toggleReason = () => {
    if (onToggleReason) onToggleReason(hotspot.id);
    else setLocalReasonOpen(v => !v);
  };
  const toggleContent = () => {
    if (onToggleContent) onToggleContent(hotspot.id);
    else setLocalContentOpen(v => !v);
  };

  const heatScore = calcHeatScore(hotspot);
  const heat = getHeatLevel(heatScore);

  return (
    // <article> so crawlers can tell where one story ends and the next begins —
    // the list is otherwise an undifferentiated run of <div>s.
    <m.article
      key={hotspot.id}
      initial={disableEntrance ? false : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: disableEntrance ? 0 : index * 0.03 }}
      className="group p-6 rounded-3xl bg-[var(--card-bg)] border border-[var(--card-border)] hover:border-[var(--card-border-hover)] hover:-translate-y-0.5 transition duration-200"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Row 1: Meta badges — kept lean.
              Removed: 可信 chip (the importance badge + 关键词 chip already
              encode trust), 直接提及/间接相关 chip (the presence of a 关键词
              chip already implies relevance — having a separate "this is
              relevant to your keyword" badge on a card matched by that
              keyword was redundant).
              Kept: importance · source · keyword · 可疑 (only when suspicious,
              acts as a warning) · heat. */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className={cn(
              'px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wider flex items-center',
              hotspot.importance === 'urgent' && 'bg-red-500/15 text-red-400 border border-red-500/20',
              hotspot.importance === 'high' && 'bg-orange-500/15 text-orange-400 border border-orange-500/20',
              hotspot.importance === 'medium' && 'bg-amber-500/15 text-amber-400 border border-amber-500/20',
              hotspot.importance === 'low' && 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20',
            )}>
              {getImportanceIcon(hotspot.importance)}
              <span className="ml-1">{hotspot.importance}</span>
            </span>
            <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              {getSourceIcon(hotspot.source)}
              {getSourceLabel(hotspot.source)}
            </span>
            {hotspot.keyword && (
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--accent-blue)]/10 text-[var(--accent-blue)] border border-[var(--accent-blue)]/20 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20">
                {hotspot.keyword.text}
              </span>
            )}
            {hotspot.isViral && (
              <span
                className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-red-500/15 text-red-400 border border-red-500/25 font-semibold"
                title={hotspot.viralReason ? VIRAL_REASON_LABEL[hotspot.viralReason] : '爆帖'}
              >
                <Flame className="w-3 h-3" />
                爆帖
              </span>
            )}
            {!hotspot.isReal && (
              <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 border border-red-500/20" title="AI 评分认为可疑">
                <ShieldAlert className="w-3 h-3" />
                可疑
              </span>
            )}
            <span className={cn('flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-[var(--input-bg)] border border-[var(--input-border)] font-medium', heat.color)}>
              <ThermometerSun className="w-3 h-3" />
              {heat.label} {heatScore}
            </span>
          </div>

          {/* Title */}
          <a
            href={hotspot.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block font-semibold text-[15px] text-[var(--text-primary)] mb-2 line-clamp-2 hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors cursor-pointer leading-snug"
          >
            {hotspot.title}
          </a>

          {/* AI Summary — quote-style block with leading bar makes it
              clearly distinct from the title and original content */}
          {hotspot.summary && (
            <div className="mb-3 pl-3 border-l-2 border-[var(--accent-blue)]/40 dark:border-blue-400/40">
              <div className="flex items-center gap-1.5 mb-0.5">
                <Sparkles className="w-3 h-3 text-[var(--accent-blue)] dark:text-blue-400" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]/80 dark:text-blue-400/70">
                  AI 摘要
                </span>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{hotspot.summary}</p>
            </div>
          )}

          {/* Media (X/Twitter photos & videos) */}
          {hotspot.media && hotspot.media.length > 0 && (
            <HotspotMedia media={hotspot.media} />
          )}

          {/* Author */}
          {hotspot.authorName && (
            <div className="flex items-center gap-2 mb-3">
              {hotspot.authorAvatar ? (
                <Image src={hotspot.authorAvatar} alt="" width={20} height={20} className="rounded-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-[var(--text-muted)]" />
              )}
              <span className="text-xs text-[var(--text-secondary)]">
                {hotspot.authorName}
                {hotspot.authorUsername && <span className="text-[var(--text-muted)] ml-1">@{hotspot.authorUsername}</span>}
              </span>
              {hotspot.authorVerified && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] dark:bg-blue-500/15 dark:text-blue-400">✓ 认证</span>
              )}
              {hotspot.authorFollowers != null && hotspot.authorFollowers > 0 && (
                <span className="text-[10px] text-[var(--text-muted)]">{hotspot.authorFollowers.toLocaleString()} 粉丝</span>
              )}
            </div>
          )}

          {/* Engagement metrics */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mb-2">
            <span className="flex items-center gap-1">
              <Target className="w-3.5 h-3.5" />
              相关性 {hotspot.relevance}%
            </span>
            {hotspot.likeCount != null && hotspot.likeCount > 0 && (
              <span className="flex items-center gap-1" title="点赞">
                <Zap className="w-3.5 h-3.5" />
                {hotspot.likeCount.toLocaleString()}
              </span>
            )}
            {hotspot.retweetCount != null && hotspot.retweetCount > 0 && (
              <span className="flex items-center gap-1" title="转发">
                <Repeat2 className="w-3.5 h-3.5" />
                {hotspot.retweetCount.toLocaleString()}
              </span>
            )}
            {hotspot.replyCount != null && hotspot.replyCount > 0 && (
              <span className="flex items-center gap-1" title="回复">
                <MessageCircle className="w-3.5 h-3.5" />
                {hotspot.replyCount.toLocaleString()}
              </span>
            )}
            {hotspot.commentCount != null && hotspot.commentCount > 0 && (
              <span className="flex items-center gap-1" title="评论">
                <MessageCircle className="w-3.5 h-3.5" />
                {hotspot.commentCount.toLocaleString()}
              </span>
            )}
            {hotspot.quoteCount != null && hotspot.quoteCount > 0 && (
              <span className="flex items-center gap-1" title="引用">
                <Quote className="w-3.5 h-3.5" />
                {hotspot.quoteCount.toLocaleString()}
              </span>
            )}
            {hotspot.viewCount != null && hotspot.viewCount > 0 && (
              <span className="flex items-center gap-1" title="浏览量">
                <Eye className="w-3.5 h-3.5" />
                {hotspot.viewCount.toLocaleString()}
              </span>
            )}
            {hotspot.danmakuCount != null && hotspot.danmakuCount > 0 && (
              <span className="flex items-center gap-1" title="弹幕">
                💬 {hotspot.danmakuCount.toLocaleString()}
              </span>
            )}
          </div>

          {/* Timestamps */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            {/* datetime carries the machine-readable timestamp; the visible text
                stays relative ("3 小时前"), which crawlers can't parse alone. */}
            {hotspot.publishedAt && (
              <time
                dateTime={hotspot.publishedAt}
                className="flex items-center gap-1"
                title={`发布于 ${formatDateTime(hotspot.publishedAt)}`}
              >
                <Clock className="w-3 h-3" />
                发布 {relativeTime(hotspot.publishedAt)}
              </time>
            )}
            <time
              dateTime={hotspot.createdAt}
              className="flex items-center gap-1"
              title={`抓取于 ${formatDateTime(hotspot.createdAt)}`}
            >
              <Activity className="w-3 h-3" />
              抓取 {relativeTime(hotspot.createdAt)}
            </time>
            {hotspot.clusterKey && (
              <Link
                href={`/story/${encodeURIComponent(hotspot.clusterKey)}`}
                className="flex items-center gap-1 text-[var(--accent-blue)]/70 dark:text-blue-400/70 hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors"
              >
                <GitBranch className="w-3 h-3" />
                查看完整事件
              </Link>
            )}
          </div>

          {/* AI relevance reason — only present for keyword-matched cards.
              Each card self-decides; the page-level "expand all" was removed. */}
          {hotspot.relevanceReason && (
            <div className="mt-2">
              <button
                type="button"
                onClick={toggleReason}
                className="flex items-center gap-1 text-[11px] text-[var(--accent-blue)]/70 dark:text-blue-400/70 hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors"
              >
                {reasonOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                关键词关联分析
              </button>
              <AnimatePresence>
                {reasonOpen && (
                  <m.div
                    key="reason"
                    initial={{ opacity: 0, scaleY: 0.95 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0, scaleY: 0.95 }}
                    style={{ transformOrigin: 'top' }}
                    className="overflow-hidden"
                  >
                    <p className="text-xs text-[var(--text-secondary)] mt-1 pl-4 border-l-2 border-[var(--accent-blue)]/20 dark:border-blue-500/20">
                      {hotspot.relevanceReason}
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Raw content - collapsible */}
          {hotspot.content && hotspot.content !== hotspot.summary && (
            <div className="mt-2">
              <button
                type="button"
                onClick={toggleContent}
                className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {contentOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <FileText className="w-3 h-3" />
                原始内容
              </button>
              <AnimatePresence>
                {contentOpen && (
                  <m.div
                    key="content"
                    initial={{ opacity: 0, scaleY: 0.95 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0, scaleY: 0.95 }}
                    style={{ transformOrigin: 'top' }}
                    className="overflow-hidden"
                  >
                    <p className="text-xs text-[var(--text-secondary)] mt-1 pl-4 border-l-2 border-[var(--card-border-hover)] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                      {hotspot.content}
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* AI rewrite — fetched on demand, cached in local state after the first call */}
          <div className="mt-2">
            <button
              type="button"
              onClick={handleRewrite}
              disabled={isRewriting}
              className="flex items-center gap-1 text-[11px] text-[var(--accent-blue)]/70 dark:text-blue-400/70 hover:text-[var(--accent-blue)] dark:hover:text-blue-400 transition-colors disabled:opacity-60"
            >
              {isRewriting ? <Loader2 className="w-3 h-3 animate-spin" /> : rewriteOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <Wand2 className="w-3 h-3" />
              {rewritten.content ? 'AI 改写' : isRewriting ? '改写中...' : 'AI 改写'}
            </button>
            <AnimatePresence>
              {rewriteOpen && (
                <m.div
                  key="rewrite"
                  initial={{ opacity: 0, scaleY: 0.95 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0, scaleY: 0.95 }}
                  style={{ transformOrigin: 'top' }}
                  className="overflow-hidden"
                >
                  <div className="pl-4 flex flex-wrap items-center gap-1 mt-1">
                    {STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setStyleInput(preset.value)}
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[10px] border transition-colors',
                          styleInput === preset.value
                            ? 'border-[var(--accent-blue)] text-[var(--accent-blue)] dark:border-blue-400 dark:text-blue-400'
                            : 'border-[var(--card-border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                    {accountPatterns?.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setStyleInput(preset.value)}
                        title={preset.value}
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[10px] border transition-colors',
                          styleInput === preset.value
                            ? 'border-violet-400 text-violet-400'
                            : 'border-violet-400/40 text-violet-400/70 hover:text-violet-400'
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="pl-4 flex flex-wrap items-center gap-1 mt-1">
                    <input
                      type="text"
                      value={styleInput}
                      onChange={(e) => setStyleInput(e.target.value)}
                      placeholder="自定义风格描述（可选）"
                      className="flex-1 min-w-[120px] px-1.5 py-0.5 rounded text-[10px] bg-transparent border border-[var(--card-border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:border-[var(--accent-blue)]"
                    />
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="px-1 py-0.5 rounded text-[10px] bg-transparent border border-[var(--card-border-hover)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                      <option value={CUSTOM_LANGUAGE_OPTION}>{CUSTOM_LANGUAGE_OPTION}</option>
                    </select>
                    {language === CUSTOM_LANGUAGE_OPTION && (
                      <input
                        type="text"
                        value={customLanguage}
                        onChange={(e) => setCustomLanguage(e.target.value)}
                        placeholder="输入目标语言"
                        className="w-20 px-1.5 py-0.5 rounded text-[10px] bg-transparent border border-[var(--card-border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:outline-none focus:border-[var(--accent-blue)]"
                      />
                    )}
                    <button
                      type="button"
                      onClick={triggerRewrite}
                      disabled={isRewriting}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border border-[var(--accent-blue)]/50 text-[var(--accent-blue)] dark:border-blue-400/50 dark:text-blue-400 hover:bg-[var(--accent-blue)]/10 transition-colors disabled:opacity-60"
                    >
                      {isRewriting ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                      重新改写
                    </button>
                  </div>
                  {rewritten.status === 'failed' ? (
                    <p className="text-xs text-red-400 mt-1 pl-4">改写失败，请重试</p>
                  ) : rewritten.content ? (
                    <p className="text-xs text-[var(--text-secondary)] mt-1 pl-4 border-l-2 border-[var(--accent-blue)]/30 dark:border-blue-400/30 whitespace-pre-wrap break-words">
                      {rewritten.content}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={toggleHistory}
                    disabled={historyLoading}
                    className="flex items-center gap-1 mt-1.5 pl-4 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-60"
                  >
                    {historyLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : historyOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    <History className="w-3 h-3" />
                    历史改写记录{history ? `（${history.length}）` : ''}
                  </button>
                  <AnimatePresence>
                    {historyOpen && history && (
                      <m.div
                        key="rewrite-history"
                        initial={{ opacity: 0, scaleY: 0.95 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        exit={{ opacity: 0, scaleY: 0.95 }}
                        style={{ transformOrigin: 'top' }}
                        className="overflow-hidden pl-4 mt-1 space-y-1.5"
                      >
                        {history.length === 0 ? (
                          <p className="text-[10px] text-[var(--text-secondary)]">暂无历史记录</p>
                        ) : (
                          history.map((entry) => (
                            <div key={entry.id} className="border-l-2 border-[var(--card-border-hover)] pl-2">
                              <p className="text-[10px] text-[var(--text-secondary)]/70">
                                {formatDateTime(entry.createdAt)}
                                {entry.style ? ` · ${entry.style}` : ''}
                                {entry.targetLanguage ? ` · ${entry.targetLanguage}` : ''}
                              </p>
                              {entry.status === 'failed' ? (
                                <p className="text-xs text-red-400">改写失败{entry.errorMessage ? `：${entry.errorMessage}` : ''}</p>
                              ) : (
                                <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                                  {entry.rewrittenContent}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </m.div>
                    )}
                  </AnimatePresence>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>

      </div>
    </m.article>
  );
}
