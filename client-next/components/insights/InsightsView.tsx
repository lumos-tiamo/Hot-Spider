'use client';
import { useEffect, useState } from 'react';
import { Network, Grid3x3, Sparkles, Map as MapIcon, Trophy } from 'lucide-react';
import { entitiesApi, hotspotsApi, type GraphNode, type GraphEdge, type HeatmapCell, type TopicCell } from '../../services/api';
import { EntityNetworkGraph } from '../keywords/EntityNetworkGraph';
import { PlatformHourHeatmap } from '../heatmap/PlatformHourHeatmap';
import { TopicsMap } from './TopicsMap';
import { ModelLeaderboard } from './ModelLeaderboard';
import { cn } from '../../lib/utils';

type InsightsTab = 'graph' | 'heatmap' | 'topics' | 'models';

const TABS: { id: InsightsTab; label: string; icon: React.ElementType }[] = [
  { id: 'graph', label: '关系图谱', icon: Network },
  { id: 'heatmap', label: '热力图', icon: Grid3x3 },
  { id: 'topics', label: 'Topics 主题地图', icon: MapIcon },
  { id: 'models', label: '模型榜单', icon: Trophy },
];

export function InsightsView() {
  const [activeTab, setActiveTab] = useState<InsightsTab>('graph');
  const [graph, setGraph] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);
  const [heatmapRange, setHeatmapRange] = useState<'7d' | '30d'>('7d');
  const [cells, setCells] = useState<HeatmapCell[] | null>(null);
  const [topicsRange, setTopicsRange] = useState<7 | 30>(7);
  const [topics, setTopics] = useState<TopicCell[] | null>(null);

  useEffect(() => {
    entitiesApi.getGraph().then(setGraph).catch(() => setGraph({ nodes: [], edges: [] }));
  }, []);

  useEffect(() => {
    setCells(null);
    hotspotsApi.getHeatmap(heatmapRange).then(setCells).catch(() => setCells([]));
  }, [heatmapRange]);

  useEffect(() => {
    setTopics(null);
    hotspotsApi.getTopics(topicsRange).then(setTopics).catch(() => setTopics([]));
  }, [topicsRange]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col h-full">
      <div className="mb-4 shrink-0">
        <div className="flex items-center gap-2.5 mb-2">
          <Sparkles className="w-5 h-5 text-[var(--accent-blue)] dark:text-blue-400" />
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">洞察</h1>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">跨实体关系网络、各平台活跃时段分布、近期热门话题地图与模型热度排行。</p>
      </div>

      <div className="flex gap-2 mb-4 shrink-0">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors',
                active
                  ? 'bg-[var(--accent-blue)]/85 text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]',
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}

        {activeTab === 'heatmap' && (
          <div className="flex gap-1 ml-auto">
            {(['7d', '30d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setHeatmapRange(r)}
                className={cn(
                  'px-3 py-2 rounded-xl text-xs font-medium transition-colors',
                  heatmapRange === r
                    ? 'bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] dark:text-blue-400'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
              >
                {r === '7d' ? '近7天' : '近30天'}
              </button>
            ))}
          </div>
        )}

        {(activeTab === 'topics' || activeTab === 'models') && (
          <div className="flex gap-1 ml-auto">
            {([7, 30] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTopicsRange(r)}
                className={cn(
                  'px-3 py-2 rounded-xl text-xs font-medium transition-colors',
                  topicsRange === r
                    ? 'bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] dark:text-blue-400'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
              >
                {r === 7 ? '近7天' : '近30天'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-[420px] rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4">
        {activeTab === 'graph' && (
          graph ? (
            <EntityNetworkGraph nodes={graph.nodes} edges={graph.edges} />
          ) : (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">加载中...</div>
          )
        )}
        {activeTab === 'heatmap' && (
          cells ? (
            <PlatformHourHeatmap cells={cells} />
          ) : (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">加载中...</div>
          )
        )}
        {activeTab === 'topics' && (
          topics ? (
            <TopicsMap cells={topics} />
          ) : (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">加载中...</div>
          )
        )}
        {activeTab === 'models' && (
          topics ? (
            <ModelLeaderboard cells={topics} />
          ) : (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">加载中...</div>
          )
        )}
      </div>
    </div>
  );
}
