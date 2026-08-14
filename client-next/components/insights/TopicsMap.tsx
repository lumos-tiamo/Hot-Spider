'use client';
import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { TopicCell } from '../../services/api';

interface Props {
  cells: TopicCell[];
}

const CATEGORY_LABELS: Record<string, string> = {
  model: '模型',
  product: '产品',
  industry: '行业',
  research: '论文',
  community: '社区',
  tips: '技巧',
};

const CATEGORY_COLORS: Record<string, string> = {
  model: '#3b82f6',
  product: '#f59e0b',
  industry: '#10b981',
  research: '#a855f7',
  community: '#06b6d4',
  tips: '#f43f5e',
};

/**
 * "Topics 主题地图" — near-term hot topics/tags, grouped by category and
 * sized by mention count, as a treemap. Reuses the same AI-generated `tags`
 * column that already powers scoring; no new AI calls. category blocks
 * subdivide into their top tags — clicking a category zooms in (echarts
 * treemap default), clicking a leaf zooms back out.
 */
export function TopicsMap({ cells }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!chartRef.current) {
      chartRef.current = echarts.init(containerRef.current, undefined, { renderer: 'svg' });
    }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';

    // The server sends up to 12 tags per category, but that many similar-sized
    // small tags crammed next to one dominant tag (e.g. "Agent" showing up
    // huge in every category) produced a wall of illegible single-character
    // slivers. Capping at 7 and pre-shading each leaf by its rank within the
    // category (darkest = most-mentioned) keeps every box readable and gives
    // the map some visual depth instead of one flat color per category.
    const MAX_LEAVES_PER_CATEGORY = 7;

    function shadeColor(hex: string, percent: number): string {
      const num = parseInt(hex.slice(1), 16);
      const amt = Math.round(2.55 * percent);
      const r = Math.min(255, Math.max(0, (num >> 16) + amt));
      const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amt));
      const b = Math.min(255, Math.max(0, (num & 0xff) + amt));
      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    }

    const byCategory = new Map<string, { name: string; value: number }[]>();
    for (const cell of cells) {
      if (!byCategory.has(cell.category)) byCategory.set(cell.category, []);
      byCategory.get(cell.category)!.push({ name: cell.tag, value: cell.count });
    }

    const data = [...byCategory.entries()].map(([category, children]) => {
      const base = CATEGORY_COLORS[category] ?? '#64748b';
      const top = [...children].sort((a, b) => b.value - a.value).slice(0, MAX_LEAVES_PER_CATEGORY);
      return {
        name: CATEGORY_LABELS[category] ?? category,
        itemStyle: { color: base },
        children: top.map((child, i) => ({ ...child, itemStyle: { color: shadeColor(base, -i * 7) } })),
      };
    });

    chartRef.current.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        backgroundColor: isDark ? '#0d0d20' : '#fff',
        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
        textStyle: { color: isDark ? '#e8eaf0' : '#1a1d2e', fontSize: 12 },
        formatter: (p: any) => `${p.name}<br/><b>${p.value}</b> 次提及`,
      },
      series: [
        {
          type: 'treemap',
          data,
          roam: false,
          nodeClick: 'zoomToNode',
          squareRatio: 1.2,
          breadcrumb: { show: true, itemStyle: { color: isDark ? '#1e2140' : '#f1f5f9' } },
          label: {
            show: true,
            color: '#fff',
            fontSize: 13,
            fontWeight: 500,
            overflow: 'truncate',
            ellipsis: '…',
          },
          upperLabel: {
            show: true,
            height: 28,
            color: '#fff',
            fontWeight: 700,
            fontSize: 13,
          },
          itemStyle: {
            borderColor: isDark ? '#0a0a16' : '#ffffff',
            borderWidth: 2,
            gapWidth: 3,
            borderRadius: 6,
          },
          levels: [
            { itemStyle: { borderWidth: 0, gapWidth: 4, borderRadius: 8 } },
            { itemStyle: { gapWidth: 3, borderRadius: 6 } },
          ],
          visibleMin: 250,
        },
      ],
    });
  }, [cells]);

  useEffect(() => {
    const resize = () => chartRef.current?.resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  if (cells.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">
        暂无数据
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" />;
}
