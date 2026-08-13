'use client';
import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { HeatmapCell } from '../../services/api';
import { getSourceLabel } from '../../lib/sourceMeta';

interface Props {
  cells: HeatmapCell[];
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

/**
 * Platform x hour-of-day activity — answers "when is each platform hottest",
 * a question the trend chart / daily digest don't already cover (those are
 * both about *what*, not *when*). Backed by GET /api/hotspots/heatmap.
 */
export function PlatformHourHeatmap({ cells }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!chartRef.current) {
      chartRef.current = echarts.init(containerRef.current, undefined, { renderer: 'svg' });
    }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const textColor = isDark ? '#8b8fa8' : '#4b5563';
    const gridLineColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';

    const platforms = [...new Set(cells.map((c) => c.platform))].sort();
    const data = cells.map((c) => [c.hour, platforms.indexOf(c.platform), c.count] as [number, number, number]);
    const maxCount = cells.reduce((m, c) => Math.max(m, c.count), 1);

    chartRef.current.setOption({
      backgroundColor: 'transparent',
      grid: { top: 12, right: 16, bottom: 28, left: 90 },
      tooltip: {
        backgroundColor: isDark ? '#0d0d20' : '#fff',
        borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
        textStyle: { color: isDark ? '#e8eaf0' : '#1a1d2e', fontSize: 12 },
        formatter: (p: any) => `${getSourceLabel(platforms[p.value[1]])} · ${p.value[0]}:00<br/><b>${p.value[2]}</b> 条`,
      },
      xAxis: {
        type: 'category',
        data: HOURS,
        splitArea: { show: true },
        axisLabel: { color: textColor, fontSize: 10, interval: 1 },
        axisLine: { lineStyle: { color: gridLineColor } },
      },
      yAxis: {
        type: 'category',
        data: platforms.map(getSourceLabel),
        splitArea: { show: true },
        axisLabel: { color: textColor, fontSize: 11 },
      },
      visualMap: {
        min: 0,
        max: maxCount,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: -4,
        textStyle: { color: textColor },
        inRange: { color: isDark ? ['#131328', '#1e3a5f', '#3b82f6', '#60a5fa'] : ['#eff6ff', '#93c5fd', '#3b82f6', '#1d4ed8'] },
      },
      series: [
        {
          type: 'heatmap',
          data,
          label: { show: false },
          emphasis: { itemStyle: { shadowBlur: 8, shadowColor: 'rgba(59,130,246,0.5)' } },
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
