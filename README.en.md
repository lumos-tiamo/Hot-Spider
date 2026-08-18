# 🛰️ Hot Spider

<p align="center">
  <a href="README.md">简体中文</a> ·
  <strong>English</strong>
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

> A real-time, multi-source AI news radar with AI-driven curation and daily digests.

## 1. Overview

Hot Spider is a hotspot tracker built for AI practitioners. It pulls from RSS/search sources (Twitter / X, Bing, HackerNews, IT Home, Xueqiu, Google DeepMind Blog and more) plus 20+ platforms via [TikHub](https://tikhub.io) — Weibo, Douyin, Bilibili, Xiaohongshu, Zhihu, Kuaishou, YouTube, Instagram, TikTok, WeChat — then runs a two-stage AI scoring pipeline (short pre-filter prompt + full 5-dim scoring) to drop noise and surface only what's worth reading. Ingestion is manual-trigger by default (an "auto-scan" toggle in Settings restores the old timed cadence).

**Stack**

- **Backend**: NestJS 11 + Express + Prisma + SQLite + Socket.io
- **Frontend**: Next.js 15 (App Router) + React 19 + TailwindCSS + lucide-react
- **AI**: any OpenAI-compatible model (DashScope / SiliconFlow / DeepSeek / OpenAI)
- **Sources**: RSS, Bing / HackerNews search, twitterapi.io, and [TikHub](https://tikhub.io)-aggregated platforms (Weibo/Douyin/Bilibili/Xiaohongshu/Zhihu/Kuaishou/YouTube/Instagram/TikTok/WeChat)

## 2. Features

### 2.1 Hotspot Radar

- 8+ ingestion sources, with keyword pre-filter to drop non-AI items from general feeds (IT Home, 36Kr, etc.)
- Two-stage AI scoring: cheap model pre-filter, full scorer for survivors — saves on AI cost
- Cross-source dedup with authority weighting (OpenAI Blog beats a V2EX repost)
- Sorted by actual publish time, automatic 30-day cleanup at 03:30 daily

### 2.2 Curated

A high-quality stream filtered by 5-axis AI scoring + source-tier bonus + threshold cut, ranked by importance.

### 2.3 Daily Digest

Auto-generated at 08:00 Beijing time every morning. Six sections: Top Stories, Model Intel, Domestic, International, AI Products, Community, Papers. Manual regeneration supported.

### 2.4 My Keywords

Subscribe to custom keywords; AI expands synonyms and judges authenticity / relevance. Updates pushed live via WebSocket; high-importance hits trigger email notifications.

### 2.5 Agent Integrations

The system exposes itself in three ways for AI apps, RSS readers, and third-party services:

- **Skill** — install on Claude Code, Cursor, or other Skill-aware tools (`/install-skill`); the AI assistant gains "query digest / curated / search by keyword" capabilities
- **RSS** — three feeds (curated / all / digest), ready for Feedly, Inoreader, etc.
- **REST API** — five auth-free JSON endpoints, drop-in for Feishu / WeCom bots and automation pipelines

### 2.6 Monitored Accounts

Track specific creators without mixing in the general feed. Add a platform + handle from the "Monitored Accounts" page:

- **Multi-platform**: X (Twitter) is fully working today; Xiaohongshu and TikTok adapters are code-complete but not yet heavily production-verified (see "Platform Support Status")
- **Per-account viral multiplier**: override how many times above an account's own rolling average counts as "viral" — useful for smaller niche accounts
- **Poll now / backfill history**: fetch the latest posts on demand, or walk further back into an account's history, without waiting for a scheduled round
- **Content-strategy distillation**: see below

### 2.7 AI Rewrite (multi-style + multi-language + history)

Any hotspot or monitored-account post can be rewritten with one click:

- **5 built-in style presets** (humorous / cliffhanger / sharp-analyst / provocative / minimalist) — one click fills the style field; a free-text field also accepts a custom style
- **Target language**: Simplified Chinese / Traditional Chinese / English / custom
- **Rewrite history**: every rewrite is archived (never overwritten) — expand "历史改写记录" to see every past version along with the style/language used

### 2.8 Content-Strategy Distillation

For a monitored account with at least 5 viral posts, click "Generate" to distill reusable expression patterns from its own viral history — not generic advice like "be authentic," but concrete, identifiable traits (e.g. "this account turns large market figures into a shock-value `$number+unit` format").

The methodology adapts [cangjie-skill](https://github.com/kangarooking/cangjie-skill) (a triple-verification method for distilling books/videos into structured Agent Skills), with two changes:

- **Evidence pre-filtering comes for free**: cangjie-skill needs a human/LLM pass to judge which passages are worth distilling; here the existing viral-post flag (`isViral`) already does that filtering
- **Cross-corroboration is enforced in code, not trusted from the model**: every pattern must be backed by at least 2 independent posts — the evidence ids the model cites are mechanically verified to actually exist in the input set and to number ≥2 after dedup; patterns that fail are dropped

Each distilled pattern links to its source posts (traceable), and shows up as an extra quick-fill button (violet) in that account's own AI-rewrite style picker.

### 2.9 Today's Topic Recommendations

A new section on the Daily Digest page, distinct from the digest itself: the digest answers "what happened today," this answers "what should I write about today." It distills 3-6 content ideas from the day's viral posts across all sources, each with a concrete reason (not filler) and clickable evidence — evidence ids are code-verified against the real dataset, so the AI can't fabricate a source.

### 2.10 Platform Rules Reference

A dedicated "Platform Rules" page — a one-time research pass on X (Twitter)'s recommendation-algorithm mechanics (no hand-engineered features, candidate isolation, multi-action weighted scoring) and account-health/rate-limit rules (self-check, temporary vs. formal suspension, appeals). Static reference content, not a live scraper; more platforms will be added as they're researched.

### 2.11 Platform Support Status

| Platform | Backend adapter | In UI | Unit-tested | Production-verified |
|---|---|---|---|---|
| X (Twitter) | ✅ complete | ✅ | ✅ | ✅ |
| Xiaohongshu | ✅ complete (`get_user_posted_notes`, needs numeric user_id) | ✅ | ✅ | partial |
| TikTok | ✅ complete (`fetch_user_post`, accepts secUid or profile URL) | ✅ | ✅ | partial (pagination cursor unverified) |
| Douyin | ❌ trending-only, no per-account fetch | ❌ | trending only | — |

Douyin currently only supports platform-wide trending (`fetch_hot_search_result`). Research confirms TikHub does support per-account fetching though — its SDK exposes `DouyinAppV3.fetch_user_post_videos(sec_user_id, max_cursor, count)`, following the same shape as the existing Xiaohongshu/TikTok adapters. Not yet implemented — PRs welcome.

### 2.12 Scan Control & Thresholds (manual by default)

**⚠️ Behavior change**: hotspot ingestion no longer runs on a timer by default — only the "Scan Now" button triggers it. This avoids over-frequent polling tripping platform rate limits (especially when a shared Twitter account backs monitored-account fetching).

To restore the old daytime-every-10-min / nightly-hourly cadence, flip the "Auto Scan" switch in Settings. The same page also configures:

- Viral-detection thresholds (multiplier / top-N / baseline window / minimum samples)
- Per-account poll cooldown (minimum interval between polls of the same account, applied uniformly across TikHub- and scraper-backed platforms)

## 3. Quick Start

> Local dev: [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md).
> Docker deploy: [docs/DEPLOY.md](docs/DEPLOY.md).

### Prerequisites

- Node.js ≥ 18 (20 LTS recommended)
- One OpenAI-compatible API key (DashScope / SiliconFlow / DeepSeek / OpenAI)

### Install

```bash
git clone https://github.com/lumos-tiamo/Hot-Spider.git
cd Hot-Spider

cd server && pnpm install && npx prisma generate && npx prisma db push
cd ../client-next && pnpm install
```

### Configure

```bash
cp server/.env.example server/.env
```

Edit `server/.env`, fill in at least these two:

```env
# AI scoring / digest generation
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MODEL_NAME=qwen-coder-turbo

# Multi-platform ingestion — without it, every source except RSS/HackerNews/Reddit
# fails with an insufficient-balance / not-configured error
TIKHUB_API_KEY=your_tikhub_api_key_here
```

### Run (two terminals)

```bash
# terminal 1
cd server && pnpm run dev   # http://localhost:3001

# terminal 2
cd client-next && pnpm run dev   # http://localhost:3000
```

Open http://localhost:3000 to use the app.

| Service       | URL                              |
| ------------- | -------------------------------- |
| Frontend      | http://localhost:3000            |
| Backend API   | http://localhost:3001            |
| Prisma Studio | `cd server && npx prisma studio` |

## 4. Project Structure

```
Hot-Spider/
├── client-next/                # Next.js frontend (App Router)
│   └── components/
│       ├── curated/
│       ├── hotspot/
│       ├── digest/             # daily digest + topic recommendations
│       ├── keywords/
│       ├── monitored-accounts/ # monitored accounts + content distillation
│       ├── platform-rules/     # platform rules reference
│       ├── agent/
│       ├── settings/           # API keys / scan control / thresholds
│       └── changelog/
├── server/                     # NestJS backend
│   └── src/
│       ├── agent/              # RSS / API / Skill exports
│       ├── curated/
│       ├── digest/             # digest + topic-recommendation generation
│       ├── entities/
│       ├── hotspots/           # ingestion + scoring
│       ├── keywords/
│       ├── monitored-accounts/ # monitored accounts CRUD + distillation
│       ├── platform-rules/     # platform rules CRUD
│       ├── rss-feeds/
│       ├── scheduler/          # cron jobs + viral detection
│       ├── settings/           # settings + scan-control config
│       └── notifications/
├── skills/hot-monitor/          # Agent Skill bundle
└── docs/
```

## 5. Agent Endpoints

Once the server is running:

```bash
# Curated RSS
curl http://localhost:3001/api/agent/rss/curated.xml

# Today's digest
curl http://localhost:3001/api/agent/digest

# Keyword search
curl "http://localhost:3001/api/agent/search?q=Claude&limit=5"

# Skill descriptor
curl http://localhost:3001/aihot-skill
```

Full reference is on the in-app **Agent** page.

## 6. Production Deployment — Getting Your Team On It

> Full step-by-step guide (with troubleshooting): [docs/DEPLOY.md](docs/DEPLOY.md).

The root `docker-compose.yml` boots three containers — `client` (Next.js), `server` (NestJS), `nginx` (reverse proxy on :80) — with no host-level nginx required. SQLite is bind-mounted at `./server/data` so data survives rebuilds. This is the exact path that's been built and verified end-to-end.

**Path A — one shared server (recommended for ongoing daily use):** rent a cheap cloud VPS (2 vCPU / 4 GB is plenty), `git clone`, fill in `server/.env` (at minimum `TIKHUB_API_KEY` and `OPENAI_API_KEY`), `docker compose up -d`, and colleagues hit `http://<server-ip>` directly — no local install needed. There's **no built-in auth**, so if this is exposed on a public IP, restrict inbound access (security-group allowlist / VPN) or add Basic Auth in front of nginx.

**Path B — everyone runs it locally:** same `git clone` + `.env` + `docker compose up -d`, just on each person's own machine (Docker Desktop required); visit `http://localhost`. No auth needed since nothing leaves the machine. **Note:** ingestion is manual-trigger by default now, so it won't burn quota on its own. If you flip on "Auto Scan" in Settings, remember it polls per running instance, not shared — five people each running it locally with Auto Scan on means 5x the TikHub call volume against whatever key(s) they use. Fine for a quick trial; for sustained daily use with Auto Scan, Path A (and only enabling it in one place) is cheaper.

## 7. License

MIT
