import type { Hotspot as RichHotspot } from '../types';

const API_BASE = '/api';

export interface Keyword {
  id: string;
  text: string;
  category: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { hotspots: number };
}

export interface Hotspot {
  id: string;
  title: string;
  content: string;
  url: string;
  source: string;
  sourceId: string | null;
  isReal: boolean;
  relevance: number;
  relevanceReason: string | null;
  keywordMentioned: boolean | null;
  importance: 'low' | 'medium' | 'high' | 'urgent';
  summary: string | null;
  viewCount: number | null;
  likeCount: number | null;
  retweetCount: number | null;
  replyCount: number | null;
  commentCount: number | null;
  quoteCount: number | null;
  danmakuCount: number | null;
  authorName: string | null;
  authorUsername: string | null;
  authorAvatar: string | null;
  authorFollowers: number | null;
  authorVerified: boolean | null;
  publishedAt: string | null;
  createdAt: string;
  keyword: { id: string; text: string; category: string | null } | null;
  isViral?: boolean;
  viralReason?: string | null;
  rewrittenContent?: string | null;
  rewriteStatus?: string | null;
}

export interface HotspotRewriteEntry {
  id: string;
  hotspotId: string;
  rewrittenContent: string | null;
  status: string;
  errorMessage: string | null;
  style: string | null;
  targetLanguage: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  content: string;
  isRead: boolean;
  hotspotId: string | null;
  createdAt: string;
}

export interface Stats {
  total: number;
  today: number;
  urgent: number;
  bySource: Record<string, number>;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// Keywords API
export const keywordsApi = {
  getAll: () => request<Keyword[]>('/keywords'),
  
  getById: (id: string) => request<Keyword>(`/keywords/${id}`),
  
  create: (data: { text: string; category?: string }) => 
    request<Keyword>('/keywords', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  
  update: (id: string, data: Partial<Keyword>) => 
    request<Keyword>(`/keywords/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  
  delete: (id: string) => 
    request<void>(`/keywords/${id}`, { method: 'DELETE' }),
  
  toggle: (id: string) => 
    request<Keyword>(`/keywords/${id}/toggle`, { method: 'PATCH' })
};

export interface HeatmapCell {
  platform: string;
  hour: number;
  count: number;
}

export interface TopicCell {
  category: string;
  tag: string;
  count: number;
}

// Hotspots API
export const hotspotsApi = {
  getAll: (params?: { 
    page?: number; 
    limit?: number; 
    source?: string; 
    importance?: string; 
    keywordId?: string;
    isReal?: string;
    isViral?: string;
    timeRange?: string;
    timeFrom?: string;
    timeTo?: string;
    sortBy?: string;
    sortOrder?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== '') searchParams.append(key, String(value));
      });
    }
    return request<{ data: Hotspot[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/hotspots?${searchParams}`
    );
  },
  
  getStats: () => request<Stats>('/hotspots/stats'),

  getHeatmap: (range: '7d' | '30d' = '7d') =>
    request<HeatmapCell[]>(`/hotspots/heatmap?range=${range}`),

  getTopics: (days: number = 7) =>
    request<TopicCell[]>(`/hotspots/topics?days=${days}`),

  getStory: (clusterKey: string) =>
    request<RichHotspot[]>(`/hotspots/story/${encodeURIComponent(clusterKey)}`),

  getById: (id: string) => request<Hotspot>(`/hotspots/${id}`),
  
  search: (query: string, sources?: string[]) => 
    request<{ results: Hotspot[] }>('/hotspots/search', {
      method: 'POST',
      body: JSON.stringify({ query, sources })
    }),
  
  delete: (id: string) =>
    request<void>(`/hotspots/${id}`, { method: 'DELETE' }),

  rewrite: (id: string, opts?: { style?: string; targetLanguage?: string }) =>
    request<Hotspot>(`/hotspots/${id}/rewrite`, { method: 'POST', body: JSON.stringify(opts ?? {}) }),

  getRewrites: (id: string) =>
    request<HotspotRewriteEntry[]>(`/hotspots/${id}/rewrites`),
};

// Notifications API
const notificationsApi = {
  getAll: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) => {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) searchParams.append(key, String(value));
      });
    }
    return request<{ data: Notification[]; unreadCount: number; pagination: any }>(
      `/notifications?${searchParams}`
    );
  },
  
  markAsRead: (id: string) => 
    request<Notification>(`/notifications/${id}/read`, { method: 'PATCH' }),
  
  markAllAsRead: () => 
    request<void>('/notifications/read-all', { method: 'PATCH' }),
  
  delete: (id: string) => 
    request<void>(`/notifications/${id}`, { method: 'DELETE' }),
  
  clear: () => 
    request<void>('/notifications', { method: 'DELETE' })
};

// Settings API
export interface SettingOut {
  key: string;
  isSecret: boolean;
  isSet: boolean;
  maskedValue: string | null;
}

export const settingsApi = {
  getAll: () => request<SettingOut[]>('/settings'),

  updateOne: (key: string, value: string) =>
    request<SettingOut>(`/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    }),
};

// Monitored accounts — settings-managed direct account polling for platforms
// with no keyword-search API (Instagram account mode, WeChat 公众号/视频号),
// aligned with X-Spider's account monitoring design: per-account viral
// multiplier override, on-demand "立即轮询", and an inline recent-posts feed.
export interface MonitoredAccount {
  id: string;
  platform: string;
  handle: string;
  label: string | null;
  isActive: boolean;
  createdAt: string;
  viralMultiplierOverride: number | null;
  contentProfile?: { status: string } | null;
}

export interface DistilledPattern {
  id: string;
  patternType: 'copywriting' | 'operations';
  interpretation: string;
  execution: string;
  futureTrigger: string;
  boundary: string;
  evidenceHotspotIds: string[];
  evidenceHotspots: Array<{ id: string; title: string; url: string; likeCount: number | null }>;
}

export interface AccountContentProfile {
  id: string;
  accountId: string;
  patterns: string; // JSON-encoded DistilledPattern[] — parse before use
  domain: string | null;
  styleSummary: string | null;
  sourceCount: number;
  status: 'done' | 'failed' | 'insufficient_data';
  errorMessage: string | null;
  generatedAt: string;
}

export const monitoredAccountsApi = {
  getAll: () => request<MonitoredAccount[]>('/monitored-accounts'),

  create: (data: { platform: string; handle: string; label?: string; viralMultiplierOverride?: number | null }) =>
    request<MonitoredAccount>('/monitored-accounts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: { label?: string | null; viralMultiplierOverride?: number | null }) =>
    request<MonitoredAccount>(`/monitored-accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  toggle: (id: string) =>
    request<MonitoredAccount>(`/monitored-accounts/${id}/toggle`, { method: 'PATCH' }),

  pollNow: (id: string) =>
    request<{ created: number; viralCount: number }>(`/monitored-accounts/${id}/poll`, { method: 'POST' }),

  backfillHistory: (id: string, maxPages?: number) =>
    request<{ created: number; viralCount: number; pagesFetched: number }>(`/monitored-accounts/${id}/backfill`, {
      method: 'POST',
      body: JSON.stringify({ maxPages }),
    }),

  getPosts: (id: string, limit?: number) =>
    request<RichHotspot[]>(`/monitored-accounts/${id}/posts${limit ? `?limit=${limit}` : ''}`),

  delete: (id: string) =>
    request<void>(`/monitored-accounts/${id}`, { method: 'DELETE' }),

  distill: (id: string) =>
    request<AccountContentProfile>(`/monitored-accounts/${id}/distill`, { method: 'POST' }),

  getContentProfile: (id: string) =>
    request<AccountContentProfile | null>(`/monitored-accounts/${id}/content-profile`),
};

// Twitter scraper fallback — colleagues each register their own throwaway
// account's cookie into the sidecar's account pool (server/src/twitter-scraper/),
// so Twitter monitoring keeps working via twscrape when TikHub is degraded.
export interface TwitterScraperAccount {
  username: string;
  active: boolean;
  last_used: string | null;
  error_msg: string | null;
}

export const twitterScraperApi = {
  listAccounts: () => request<TwitterScraperAccount[]>('/twitter-scraper/accounts'),

  addAccount: (data: { username: string; authToken: string; ct0: string }) =>
    request<{ username: string; status: string }>('/twitter-scraper/accounts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  removeAccount: (username: string) =>
    request<void>(`/twitter-scraper/accounts/${username}`, { method: 'DELETE' }),
};

// Manual trigger
export const triggerHotspotCheck = () =>
  request<{ message: string; isScanning: boolean; lastScanStartedAt?: string; lastScanFinishedAt?: string }>(
    '/check-hotspots',
    { method: 'POST' },
  );

export const getScanStatus = () =>
  request<{
    isScanning: boolean;
    lastScanStartedAt: string | null;
    lastScanFinishedAt: string | null;
    lastScanError: string | null;
  }>('/scan-status');

// Curated
export const curatedApi = {
  getAll: (
    period: 'today' | 'week' = 'today',
    limit = 20,
    offset = 0,
    opts: { category?: string; region?: string; search?: string } = {},
  ) => {
    const params = new URLSearchParams({ period, limit: String(limit), offset: String(offset) });
    if (opts.category) params.set('category', opts.category);
    if (opts.region) params.set('region', opts.region);
    if (opts.search) params.set('search', opts.search);
    return fetch(`/api/curated?${params}`).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    });
  },
};

// Digest
export const digestApi = {
  getToday: () => fetch('/api/digest/today').then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
  // Returns null when the digest doesn't exist yet for a given date. The backend
  // answers 200 with an *empty* body (Nest serialises `null` as zero bytes), not
  // a 404 — so check for empty text before parsing, or `r.json()` throws.
  getByDate: (date: string) =>
    fetch(`/api/digest/${date}`)
      .then(r => (r.ok ? r.text() : ''))
      .then(text => (text.trim() ? JSON.parse(text) : null)),
  getRecent: () => fetch('/api/digest/recent').then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
  generate: (date?: string) =>
    fetch(`/api/digest/generate${date ? `?date=${date}` : ''}`, { method: 'POST' }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    }),
};

export const topicRecommendationApi = {
  getByDate: (date: string) =>
    fetch(`/api/topic-recommendations/${date}`)
      .then(r => (r.ok ? r.text() : ''))
      .then(text => (text.trim() ? JSON.parse(text) : null)),
  generate: (date?: string) =>
    fetch(`/api/topic-recommendations/generate${date ? `?date=${date}` : ''}`, { method: 'POST' }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    }),
};

export interface PlatformRule {
  id: string;
  platform: string;
  category: 'algorithm' | 'account_health' | 'aeo_market_gap';
  title: string;
  body: string;
  sourceNote: string | null;
  sourceTier: 'primary' | 'secondary';
  sourceUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export const platformRulesApi = {
  getAll: (platform?: string) =>
    request<PlatformRule[]>(`/platform-rules${platform ? `?platform=${platform}` : ''}`),
};

export interface ChatSession {
  id: string;
  title: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

// Chat sessions
export const chatApi = {
  createSession: (title?: string): Promise<ChatSession> =>
    fetch('/api/chat/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    }),
  getSessions: (): Promise<ChatSession[]> => fetch('/api/chat/sessions').then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
  deleteSession: (id: string) =>
    fetch(`/api/chat/sessions/${id}`, { method: 'DELETE' }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    }),
  getMessages: (sessionId: string): Promise<ChatMessage[]> =>
    fetch(`/api/chat/sessions/${sessionId}/messages`).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
      return r.json();
    }),
};

// Entities (My Follows knowledge cards)
export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  createdAt: string;
  publishedAt?: string;
  summary: string | null;
  importance?: 'low' | 'medium' | 'high' | 'urgent';
  qualityScore?: number;
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface EntityRelationItem {
  id: string;
  fromName: string;
  toName: string;
  relation: string;
}

export interface RelatedData {
  type: string;
  summary: string;
  relatedCompanies: string[];
  relatedModels: string[];
  relatedProducts: string[];
  competesWith: string[];
  aliases: string[];
  tags: string[];
}

export interface EntityCardSummary {
  id: string;
  keywordId: string;
  name: string;
  type: string | null;
  summary: string | null;
  relatedData: string | null; // JSON string
  lastRefresh: string;
  createdAt: string;
  keyword: { id: string; text: string; isActive: boolean };
  todayMentions: number;
  latestNews: NewsItem[];
}

export interface EntityCardDetail extends EntityCardSummary {
  trend: TrendPoint[];
  relations: EntityRelationItem[];
}

export interface GraphNode {
  name: string;
  type: string;
  isTracked: boolean;
}

export interface GraphEdge {
  id: string;
  fromName: string;
  toName: string;
  relation: string;
}

export const entitiesApi = {
  getAll: () => request<EntityCardSummary[]>('/entities'),
  getOne: (id: string) => request<EntityCardDetail>(`/entities/${id}`),
  getGraph: () => request<{ nodes: GraphNode[]; edges: GraphEdge[] }>('/entities/graph'),
  refresh: (id: string) =>
    request<EntityCardSummary>(`/entities/${id}/refresh`, { method: 'POST' }),
  getNewsForName: (name: string, limit = 6) =>
    request<NewsItem[]>(`/entities/news?name=${encodeURIComponent(name)}&limit=${limit}`),
};

// Agent
const agentApi = {
  getCurated: (limit = 20) => fetch(`/api/agent/curated?limit=${limit}`).then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
  search: (q: string) => fetch(`/api/agent/search?q=${encodeURIComponent(q)}`).then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
  getStats: () => fetch('/api/agent/stats').then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    return r.json();
  }),
};
