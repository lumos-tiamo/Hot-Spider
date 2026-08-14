'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { getSourceIcon } from '../../lib/sourceMeta';

/**
 * Curated top-level platforms only — NOT every value FilterSortBar's 来源
 * dropdown accepts (that list also has ~20 individual RSS feeds/subreddits,
 * far too many for a tab strip). Empty string ('') is "全部", matching
 * FilterState.source's existing convention. Same visual/scroll pattern as
 * HotspotTabs (category tabs) — a second, parallel way to slice the same list.
 */
const SOURCES: { value: string; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'twitter', label: 'X' },
  { value: 'weibo', label: '微博' },
  { value: 'douyin', label: '抖音' },
  { value: 'xiaohongshu', label: '小红书' },
  { value: 'zhihu', label: '知乎' },
  { value: 'kuaishou', label: '快手' },
  { value: 'bilibili', label: 'Bilibili' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'wechat_mp', label: '微信公众号' },
  { value: 'wechat_channels', label: '微信视频号' },
  { value: 'hackernews', label: 'HackerNews' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'cocoloop', label: 'CocoLoop' },
];

interface SourceTabsProps {
  activeSource: string;
  onChange: (source: string) => void;
}

export function SourceTabs({ activeSource, onChange }: SourceTabsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const handleScrollRight = () => {
    scrollRef.current?.scrollBy({ left: 120, behavior: 'smooth' });
  };

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide touch-pan-x pr-8"
      >
        {SOURCES.map(s => (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange(s.value)}
            className={cn(
              'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap',
              activeSource === s.value
                ? 'bg-[var(--tab-active-bg)] text-[var(--tab-active-text)] border border-[var(--tab-active-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--tab-hover-bg)]',
            )}
          >
            {s.value && getSourceIcon(s.value, 'w-3.5 h-3.5')}
            {s.label}
          </button>
        ))}
      </div>
      {canScrollRight && (
        <>
          <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-12 bg-linear-to-l from-[var(--bg-base)] via-[var(--bg-base)]/80 to-transparent" />
          <button
            type="button"
            onClick={handleScrollRight}
            aria-label="向右滚动查看更多来源"
            className="absolute top-1/2 -translate-y-1/2 right-0 z-10 w-6 h-6 rounded-full flex items-center justify-center bg-[var(--card-bg)] border border-[var(--card-border-hover)] text-[var(--text-secondary)] hover:text-[var(--accent-blue)] dark:hover:text-blue-400 shadow-sm transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
