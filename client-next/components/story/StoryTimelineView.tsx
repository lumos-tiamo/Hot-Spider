'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, GitBranch } from 'lucide-react';
import { hotspotsApi } from '../../services/api';
import { HotspotCard } from '../hotspot/HotspotCard';
import { PageLoader } from '../common/Loader';
import { EmptyState } from '../common/EmptyState';
import type { Hotspot } from '../../types';

interface Props {
  clusterKey: string;
}

/**
 * "事件时间线" — same real-world event, however many sources reported it,
 * read as one chronological thread instead of scattered disconnected cards.
 * Backed by GET /api/hotspots/story/:clusterKey (all rows sharing a
 * clusterKey, oldest first) — inspired by AIHOT's per-story timeline, but
 * without a separately-AI-generated "digest": the cluster main's own summary
 * already serves that role, at zero extra AI cost.
 */
export function StoryTimelineView({ clusterKey }: Props) {
  const [items, setItems] = useState<Hotspot[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setItems(null);
    setError(false);
    hotspotsApi
      .getStory(clusterKey)
      .then(setItems)
      .catch(() => setError(true));
  }, [clusterKey]);

  const main = items?.find((h) => h.isClusterMain) ?? items?.[0];

  return (
    <div className="px-4 py-6 max-w-3xl mx-auto">
      <Link
        href="/hotspot"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        返回热点雷达
      </Link>

      <div className="flex items-center gap-2.5 mb-1">
        <GitBranch className="w-5 h-5 text-[var(--accent-blue)] dark:text-blue-400" />
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">事件时间线</h1>
      </div>

      {error ? (
        <EmptyState variant="radar" title="事件不存在" description="这个事件可能已被清理，或链接有误。" />
      ) : !items ? (
        <PageLoader />
      ) : (
        <>
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            {main?.title} 共 {items.length} 条报道，按时间顺序排列
          </p>
          <div className="relative">
            <div className="absolute left-2 top-2 bottom-2 w-px bg-[var(--card-border)]" />
            <div className="space-y-4">
              {items.map((hotspot, i) => (
                <div key={hotspot.id} className="relative pl-8">
                  <span className="absolute left-[3px] top-6 w-2.5 h-2.5 rounded-full bg-[var(--accent-blue)] dark:bg-blue-500 ring-4 ring-[var(--bg-base)]" />
                  <HotspotCard hotspot={hotspot} index={i} disableEntrance />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
