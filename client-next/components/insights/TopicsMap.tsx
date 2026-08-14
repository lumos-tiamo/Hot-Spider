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

    const byCategory = new Map<string, { name: string; value: number }[]>();
    for (const cell of cells) {
      if (!byCategory.has(cell.category)) byCategory.set(cell.category, []);
      byCategory.get(cell.category)!.push({ name: cell.tag, value: cell.count });
    }

    const data = [...byCategory.entries()].map(([category, children]) => ({
      name: CATEGORY_LABELS[category] ?? category,
      children,
      itemStyle: { color: CATEGORY_COLORS[category] ?? '#64748b' },
    }));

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
          breadcrumb: { show: true, itemStyle: { color: isDark ? '#1e2140' : '#f1f5f9' } },
          label: {
            show: true,
            color: '#fff',
            fontSize: 12,
            fontWeight: 500,
          },
          upperLabel: {
            show: true,
            height: 26,
            color: '#fff',
            fontWeight: 600,
          },
          itemStyle: {
            borderColor: isDark ? '#0a0a16' : '#ffffff',
            borderWidth: 2,
            gapWidth: 2,
          },
          levels: [
            { itemStyle: { borderWidth: 0, gapWidth: 3 } },
            { itemStyle: { gapWidth: 2 } },
          ],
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
