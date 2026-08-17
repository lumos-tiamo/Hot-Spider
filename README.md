# 🛰️ Hot Spider

<p align="center">
  <strong>简体中文</strong> ·
  <a href="README.en.md">English</a>
</p>

<p align="center">
  <img alt="License" src="https://img.shields.io/github/license/lumos-tiamo/Hot-Spider?color=blue">
  <img alt="Stars" src="https://img.shields.io/github/stars/lumos-tiamo/Hot-Spider?style=flat&logo=github">
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/lumos-tiamo/Hot-Spider?color=orange">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A518-43853d?logo=node.js&logoColor=white">
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white">
</p>

> 一款实时聚合多源 AI 资讯、AI 自动评分精选、生成每日日报的开源工具。

## 一、项目简介

Hot Spider 是一个面向 AI 行业从业者的热点雷达。系统每 10 分钟从 Twitter / X、Bing、HackerNews、IT之家、雪球、Google DeepMind Blog 等 RSS/搜索源，以及通过 [TikHub](https://tikhub.io) 接入的微博、抖音、B站、小红书、知乎、快手、YouTube、Instagram、TikTok、微信公众号/视频号等 20+ 平台抓取最新资讯，通过两阶段 AI 评分（短 prompt 预筛 + 5 维评分）筛掉噪音，把真正值得看的内容沉淀到「精选」「AI 日报」「我的关注」三个视图中。

技术栈：

- **后端**：NestJS 11 + Express + Prisma + SQLite + Socket.io
- **前端**：Next.js 15 + React 19 + TailwindCSS + lucide-react
- **AI**：兼容 OpenAI 协议的任意模型（阿里云百炼 / 硅基流动 / DeepSeek / OpenAI 均可）
- **数据源**：RSS、Bing/HackerNews 搜索、twitterapi.io，以及 [TikHub](https://tikhub.io) 聚合的微博/抖音/B站/小红书/知乎/快手/YouTube/Instagram/TikTok/微信等平台

## 二、核心功能

### 1. 热点雷达（多源聚合 + AI 评分）

- 20+ 信息源持续抓取，关键词预过滤跳过非 AI 内容（IT之家 / 36氪 / 财联社等综合源）
- 两阶段评分：便宜模型预筛 → 完整评分，节省 AI 调用成本
- 同事件多源去重，按权威性挑主条（OpenAI Blog 优先于 V2EX 转发）
- 默认按真实发布时间排序，每天凌晨 03:30 自动清理 30 天前数据

### 2. 精选模式

经 AI 五维评分 + tier 加成 + 阈值过滤后的高质量资讯流，按重要度排序。

### 3. AI 日报

每天北京时间早上 8:00 自动生成，包含「今日重点 / 模型情报 / 国内国外动态 / AI 产品 / 社区热议 / 论文趋势」六大板块，可手动重新生成。

### 4. 我的关注

订阅自定义关键词，AI 自动扩展同义词、判断真伪与相关性。订阅后实时通过 WebSocket 推送，重要热点可触发邮件通知。

### 5. Agent 接入

把整个系统封装为三种接入方式，让 AI 应用 / RSS 阅读器 / 第三方服务都能消费：

- **Skill**：在 Claude Code、Cursor 等支持 Skills 的工具中 `/install-skill`，AI 助手自动获得「查日报、查精选、按关键词搜索」能力
- **RSS**：精选 / 全量 / 日报三个 RSS Feed，可被 Feedly、Inoreader 等订阅
- **REST API**：5 个无认证 JSON 接口，可直接接入飞书机器人、企业微信、自动化工作流

## 三、快速开始

> 详细的本地运行说明见 [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md)；
> 服务器 Docker 部署（含团队共享/同事本地部署两种路径）见「六、生产部署」或 [docs/DEPLOY.md](docs/DEPLOY.md)。

### 前置条件

- Node.js ≥ 18（推荐 20 LTS）
- 一个兼容 OpenAI 协议的 AI API Key（阿里云百炼 / 硅基流动 / DeepSeek 任选其一）

### 1. 克隆并安装

```bash
git clone https://github.com/lumos-tiamo/Hot-Spider.git
cd Hot-Spider

cd server && pnpm install && npx prisma generate && npx prisma db push
cd ../client-next && pnpm install
```

### 2. 配置环境变量

```bash
cp server/.env.example server/.env
```

编辑 `server/.env`，至少填入以下两项：

```env
# AI 打分/日报用
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MODEL_NAME=qwen-coder-turbo

# 多平台热点抓取用 —— 不填的话除 RSS/HackerNews/Reddit 外的来源都会报余额不足/未配置
TIKHUB_API_KEY=your_tikhub_api_key_here

# 可选
TWITTER_API_KEY=your_twitter_api_key_here
```

### 3. 启动（两个终端）

```bash
# 终端 1
cd server && pnpm run dev   # http://localhost:3001

# 终端 2
cd client-next && pnpm run dev   # http://localhost:3000
```

打开 http://localhost:3000，即可看到主界面。

| 服务          | 地址                             |
| ------------- | -------------------------------- |
| 前端页面      | http://localhost:3000            |
| 后端 API      | http://localhost:3001            |
| Prisma Studio | `cd server && npx prisma studio` |

> 想在本地（不用 Docker）测试「Twitter 抓取兜底」功能？需要额外起第三个终端，见 [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md#-twitter-抓取兜底可选第三个终端)。默认关闭，不需要就跳过。

## 四、项目结构

```
Hot-Spider/
├── client-next/         # Next.js 前端（App Router）
│   └── src/components/
│       ├── curated/     # 精选
│       ├── hotspot/     # 热点雷达
│       ├── digest/      # AI 日报
│       ├── keywords/    # 我的关注
│       ├── agent/       # Agent 接入
│       └── changelog/   # 更新日志
├── server/              # NestJS 后端
│   └── src/
│       ├── agent/       # Agent 接入：RSS / API / Skill
│       ├── curated/     # 精选筛选
│       ├── digest/      # 日报生成
│       ├── entities/    # 关键词聚合
│       ├── hotspots/    # 热点抓取与评分
│       ├── keywords/    # 关键词管理
│       ├── rss-feeds/   # RSS 信源
│       ├── scheduler/   # 定时任务
│       └── notifications/
├── skills/hot-monitor/  # Agent Skill 包
└── docs/                # 项目文档
```

## 五、Agent 接入示例

启动服务后，所有 Agent 接口已可用：

```bash
# 精选 RSS
curl http://localhost:3001/api/agent/rss/curated.xml

# 查询今日 AI 日报
curl http://localhost:3001/api/agent/digest

# 按关键词搜索
curl "http://localhost:3001/api/agent/search?q=Claude&limit=5"

# Skill 描述
curl http://localhost:3001/aihot-skill
```

更多用法见前端「Agent 接入」页。

## 六、生产部署 —— 让同事用起来

> 完整的分步指南（含排障）见 [docs/DEPLOY.md](docs/DEPLOY.md)。这里给两条实测跑通的路径，按你的场景选。

### 架构

根目录 `docker-compose.yml` 一次性拉起四个容器，自带反向代理，**不需要额外配置宿主机 nginx**：

```
访问方 → nginx 容器(:80)
           ├─ /              → client 容器(:3000)  Next.js
           ├─ /api/、/socket.io/ → server 容器(:3001)  NestJS
                                        │
                                        └─ 内部调用 → twitter-scraper 容器(:8000)
                                           （可选，TikHub 额度耗尽时的 Twitter 抓取兜底）
```

SQLite 数据库通过 `./server/data` 挂载到宿主机，容器重建/更新不丢数据。这条路径（`git clone` → 填 `.env` → `docker compose up -d`）已经完整构建镜像、跑通联调验证过。`twitter-scraper` 默认不需要任何配置就能起来——详见 [docs/DEPLOY.md](docs/DEPLOY.md#-twitter-抓取兜底可选)。

### 路径一：团队共享一台服务器（长期日常使用推荐）

同事共享同一份数据、同一个调度器，只需要一台便宜的云服务器（阿里云/腾讯云轻量应用服务器，2 核 4G 足够）：

```bash
git clone https://github.com/lumos-tiamo/Hot-Spider.git
cd Hot-Spider
cp server/.env.production.example server/.env
vim server/.env    # 至少填 TIKHUB_API_KEY、OPENAI_API_KEY

docker compose up -d
```

同事直接访问 `http://<服务器公网IP>` 即可，无需安装任何本地环境。

> 想绑域名走 HTTPS？大陆服务器需要先完成 ICP 备案（耗时数天到数周）；如果只是给内部同事用，直接用 IP 访问是最快的路径，域名/HTTPS 可以后续再补。

**⚠️ 默认没有登录鉴权** —— 只要暴露在公网 IP 上，任何人拿到地址都能直接访问、改设置。给团队用至少做一件事：
- 云服务商安全组只放行公司出口 IP / VPN 网段，或
- 在 nginx 容器前加一层 Basic Auth。

### 路径二：同事各自本地部署

不需要共享服务器、每人在自己电脑上跑一份。前提是装好 Docker Desktop，然后同样是：

```bash
git clone https://github.com/lumos-tiamo/Hot-Spider.git
cd Hot-Spider
cp server/.env.example server/.env
# 填 TIKHUB_API_KEY / OPENAI_API_KEY
docker compose up -d
```

访问 `http://localhost` 即可。因为只跑在本机、不对外暴露，**不需要额外鉴权**。

**⚠️ 但要注意成本**：调度器每 10 分钟抓一次（早 8 点到晚 11 点，凌晨降频到每小时），且是"每个运行实例各自轮询"，不是共享结果。5 个同事各自本地部署 = 5 份独立调度器同时打 TikHub，调用量是单机部署的 5 倍。如果大家共用同一个 `TIKHUB_API_KEY`，这个倍数会直接体现在余额消耗速度上。只是临时体验/试用没问题；长期高频使用建议走路径一的共享部署。

## 七、License

MIT
