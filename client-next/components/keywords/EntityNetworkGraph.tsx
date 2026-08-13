'use client';
import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { GraphNode, GraphEdge } from '../../services/api';

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

const TYPE_STYLE: Record<string, { color: string; label: string }> = {
  company: { color: '#10b981', label: '公司' },
  model: { color: '#8b5cf6', label: '模型' },
  product: { color: '#f59e0b', label: '产品' },
  technology: { color: '#3b82f6', label: '技术' },
  person: { color: '#ec4899', label: '人物' },
  satellite: { color: '#6b7280', label: '关联（未关注）' },
};

const RELATION_LABEL: Record<string, string> = {
  related_to: '相关',
  sibling_model: '同系列',
  integrated_by: '被集成',
  competes_with: '竞争',
};

function styleFor(type: string) {
  return TYPE_STYLE[type] ?? TYPE_STYLE.technology;
}

/**
 * Full cross-entity relationship network — every tracked EntityCard plus its
 * EntityRelation edges, backed by GET /api/entities/graph. Distinct from
 * EntityRelationGraph.tsx, which stays a single-entity star chart for the
 * keyword detail panel; this is the "how do all my tracked entities relate
 * to each other" view, on the Insights page.
 */
export function EntityNetworkGraph({ nodes, edges }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (!chartRef.current) {
      chartRef.current = echarts.init(containerRef.current, undefined, { renderer: 'svg' });
    }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const tc = isDark ? '#c4c6d0' : '#374151';
    const tm = isDark ? '#8b8fa8' : '#9ca3af';

    const types = [...new Set(nodes.map((n) => n.type))];
    const categoryIndex = new Map(types.map((t, i) => [t, i]));

    const chartNodes = nodes.map((n) => {
      const { color } = styleFor(n.type);
      return {
        id: n.name,
        name: n.name,
        category: categoryIndex.get(n.type),
        symbolSize: n.isTracked ? 40 : 22,
        itemStyle: n.isTracked
          ? { color, borderColor: '#fff3', borderWidth: 1.5 }
          : { color: color + '33', borderColor: color, borderWidth: 1 },
        label: { show: true, fontSize: n.isTracked ? 12 : 10, color: tc, position: n.isTracked ? 'inside' : 'bottom' },
      };
    });

    const chartLinks = edges.map((e) => ({
      source: e.fromName,
      target: e.toName,
      label: { show: true, formatter: RELATION_LABEL[e.relation] ?? e.relation, fontSize: 9, color: tm },
      lineStyle: { color: tm, width: 1.2, curveness: 0.1, opacity: 0.5 },
    }));

    chartRef.current.setOption(
      {
        backgroundColor: 'transparent',
        tooltip: {
          formatter: (p: any) =>
            p.dataType === 'node'
              ? `<b style="color:${isDark ? '#e8eaf0' : '#1a1d2e'}">${p.data.name}</b>`
              : `<span style="color:${tm}">${p.data.label?.formatter ?? ''}</span>`,
          backgroundColor: isDark ? '#0d0d20' : '#fff',
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
          extraCssText: 'border-radius:8px;padding:6px 10px;',
        },
        series: [
          {
            type: 'graph',
            layout: 'force',
            animation: true,
            data: chartNodes,
            links: chartLinks,
            categories: types.map((t) => ({ name: styleFor(t).label, itemStyle: { color: styleFor(t).color } })),
            roam: true,
            draggable: true,
            force: { repulsion: 180, gravity: 0.05, edgeLength: [80, 200], friction: 0.68 },
            edgeSymbol: ['none', 'arrow'],
            edgeSymbolSize: [0, 6],
            label: { position: 'bottom', fontSize: 10 },
            lineStyle: { width: 1.2 },
            emphasis: { focus: 'adjacency', scale: true, itemStyle: { borderWidth: 3 }, lineStyle: { width: 2 } },
          },
        ],
        legend: {
          bottom: 4,
          left: 'center',
          data: types.map((t) => styleFor(t).label),
          textStyle: { color: tm, fontSize: 10 },
          itemWidth: 8,
          itemHeight: 8,
          icon: 'circle',
          itemGap: 10,
        },
      },
      true,
    );
  }, [nodes, edges]);

  useEffect(() => {
    const resize = () => chartRef.current?.resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">
        暂无实体数据，先在"我的关注"里添加几个关键词
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" />;
}
