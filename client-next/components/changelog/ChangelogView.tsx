import { History } from "lucide-react";
import { cn } from "../../lib/utils";
import { BackToTop } from "../common/BackToTop";

/**
 * Changelog entries — most recent first.
 * Update this array each time a meaningful user-facing change ships.
 */
interface ChangelogEntry {
  date: string; // YYYY-MM-DD
  version?: string;
  tag?: "feature" | "fix" | "tweak";
  items: string[];
}

const CHANGELOG: ChangelogEntry[] = [
  {
    date: "2026-08-17",
    tag: "feature",
    items: [
      "🐦 新增 Twitter 抓取兜底：TikHub 额度耗尽或熔断跳闸时，自动切换到独立的 twscrape 抓取服务，由同事各自贡献一个小号组成账号池，避免 Twitter 监控因为 TikHub 单点故障整体中断",
      "⚙️ 设置页新增「Twitter 抓取兜底」卡片：开关 + 账号池管理（贴 cookie 添加、查看在线/异常状态、一键移除），默认关闭，不影响现有行为",
    ],
  },
  {
    date: "2026-08-14",
    tag: "feature",
    items: [
      "🧩 新增 CocoLoop Skill 热榜作为趋势来源",
      "🔌 新增 MCP Server，作为 Skill / RSS / REST API 之外的第 4 种 Agent 接入方式",
      "⏮️ 监控账号新增「历史回溯」：一次性拉取账号过去的历史发帖，不用只能从添加那一刻起监控",
      "🎬 Bilibili 数据源迁移到 TikHub 适配器，替换掉原来不稳定的直接爬取方式",
      "💬 Twitter 新增评论抓取能力；知乎/微博/B站/小红书/抖音/快手等来源的权威度加权改为按平台差异化，不再一刀切",
      "🕸️ 实体关系图谱接口加了节点数量上限，避免热点关键词多了之后图谱无限膨胀",
    ],
  },
  {
    date: "2026-08-14",
    tag: "feature",
    items: [
      "🗺️ 洞察页新增「Topics 主题地图」：按分类（模型/产品/行业/论文/社区/技巧）+ 标签聚合近期热点，用面积树图直观呈现哪些话题真正在热",
      "🏆 洞察页新增「模型榜单」：从同一份标签统计里筛出模型类目，按提及量排出当前热门 AI 模型排行",
      "🧵 新增「事件时间线」：同一事件被多个信源报道时，点击热点卡片的「查看完整事件」可看到该事件按时间顺序排列的完整报道链路，而不是分散的孤立卡片",
      "🔌 Agent 接入页补充最新的 11 个数据源覆盖范围（YouTube/Instagram/TikTok/小红书/微信等）",
      "📜 更新日志改为记录 Hot Spider 自己的真实迭代历史，不再沿用 fork 前 ai-hot-radar 项目的旧日志",
    ],
  },
  {
    date: "2026-08-14",
    version: "v1.3",
    tag: "feature",
    items: [
      "👥 监控账号扩展到 Twitter/X、小红书、TikTok：Twitter 直接复用已有的账号抓取能力；小红书新增按用户 ID 监控；TikTok 支持直接粘贴主页链接自动解析成内部 ID，无需自己去找",
      "📄 监控账号从设置页拆分成独立页面，加入侧边栏导航，账号按平台分组展示",
      "🔧 修复「按来源查看」的一个遗漏：小红书/TikTok 现在能同时显示搜索类内容和账号监控类内容，此前只会显示其中一种",
    ],
  },
  {
    date: "2026-08-14",
    version: "v1.2",
    tag: "feature",
    items: [
      "🕷️ 品牌重命名：AI Hot Radar → Hot Spider，全站文案、SEO 元数据、结构化数据同步更新",
      "🎨 全新原创 Logo：几何风格蜘蛛图标（呼应「spider = 网络爬虫」的产品定位，不是漫威 Spider-Man）",
      "🏷️ 热点雷达页新增「按来源」标签页：X/微博/抖音/小红书/知乎/快手/Bilibili/YouTube/Instagram/微信公众号/微信视频号/HackerNews/Reddit，一键筛选，与筛选面板的来源下拉共享同一份状态",
    ],
  },
  {
    date: "2026-08-14",
    version: "v1.1",
    tag: "feature",
    items: [
      "▶️ 接入 YouTube 关键词搜索（官方趋势接口在绝大多数分类下不返回数据，改用搜索接口）",
      "📷 接入 Instagram：话题标签搜索 + 指定账号监控双模式",
      "💬 接入微信视频号账号监控，自动解析出真实可分享的 weixin.qq.com 短链接（而非构造一个假链接）",
      "📰 接入微信公众号框架（文章列表按账号抓取，需在 TikHub 后台单独开通权限）",
      "🗂️ 新增通用「监控账号」系统：没有关键词搜索接口的平台，可直接在界面里添加账号，下一轮扫描自动生效，无需改代码",
    ],
  },
  {
    date: "2026-08-13",
    version: "v1.0",
    tag: "feature",
    items: [
      "🌐 接入 TikHub 作为核心数据源：Twitter/X 深度整合（关键词搜索 + 大V账号监控），并新增微博热搜、抖音热榜、小红书热榜、知乎热榜、快手热榜五个平台",
      "🔥 从 X-Spider 移植爆帖检测：基于账号自身历史基线 + 本轮排名双信号判定，与 AI 打分并行叠加",
      "✍️ 从 X-Spider 移植 AI 改写：结合互动数据与爆款理由生成改写建议",
      "🖼️ 新增媒体 CDN 代理：解决 X/抖音等平台的图片视频因跨域 Referer 被拒的问题",
      "📊 洞察页上线：跨实体关系网络图谱 + 平台×小时活跃度热力图",
      "💬 AI 问答页上线：基于最近热点内容的 RAG 对话",
      "⚙️ 设置页上线：TikHub API Key 管理 + 各数据源平台开关，均支持无需重启即时生效",
    ],
  },
  {
    date: "2026-08-13",
    tag: "tweak",
    items: [
      "🍴 Hot Spider fork 自开源项目 ai-hot-radar（已获原作者书面授权二次开发），沿用其 RSS/搜索引擎聚合 + AI 两阶段评分框架与 Next.js + NestJS 技术栈，此前的产品迭代历史属于原项目，不再收录于本日志",
    ],
  },
];

const TAG_STYLES: Record<
  NonNullable<ChangelogEntry["tag"]>,
  { label: string; className: string }
> = {
  feature: {
    label: "新功能",
    className: "bg-[var(--accent-blue)]/15 text-[var(--accent-blue)] border-[var(--accent-blue)]/25 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/20",
  },
  fix: {
    label: "修复",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  },
  tweak: {
    label: "优化",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  },
};

export function ChangelogView() {
  return (
    <div className="px-4 py-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-2.5 mb-2">
        <History className="w-5 h-5 text-[var(--accent-blue)] dark:text-blue-400" />
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          更新日志
        </h1>
      </div>
      <p className="text-xs text-[var(--text-muted)] mb-6">
        Hot Spider 的产品迭代记录，按时间顺序倒排
      </p>

      <div className="relative">
        {/* timeline line */}
        <div className="absolute left-2 top-2 bottom-2 w-px bg-[var(--card-border)]" />

        <ul className="space-y-6">
          {CHANGELOG.map((entry, i) => (
            // Index, not entry.date — several entries legitimately share the
            // same ship date, and entry.date alone isn't unique across them.
            <li key={i} className="relative pl-8">
              {/* dot */}
              <span className="absolute left-[3px] top-2 w-2.5 h-2.5 rounded-full bg-[var(--accent-blue)] dark:bg-blue-500 ring-4 ring-[var(--bg-base)]" />

              <div className="rounded-3xl bg-[var(--card-bg)] border border-[var(--card-border)] p-5">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {entry.date}
                  </span>
                  {entry.version && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[var(--input-bg)] text-[var(--text-muted)] border border-[var(--input-border)]">
                      {entry.version}
                    </span>
                  )}
                  {entry.tag && (
                    <span
                      className={cn(
                        "text-[10px] px-2 py-0.5 rounded-md border font-medium",
                        TAG_STYLES[entry.tag].className,
                      )}
                    >
                      {TAG_STYLES[entry.tag].label}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {entry.items.map((item, j) => (
                    <li
                      key={j}
                      className="text-sm text-[var(--text-secondary)] pl-4 relative before:content-['•'] before:absolute before:left-0 before:text-[var(--accent-blue)]/60 dark:before:text-blue-400/60"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <BackToTop />
    </div>
  );
}
