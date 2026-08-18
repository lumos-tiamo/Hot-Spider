# 🚀 生产部署指南

用 Docker 把 Hot Spider 部署到自己的服务器，或者同事各自本地跑一份。整套栈是 **四个容器**：`client`（Next.js 前端）、`server`（NestJS 后端）、`nginx`（反向代理，统一暴露 80 端口）、`twitter-scraper`（可选的 Twitter 抓取兜底，TikHub 额度耗尽时的备用数据源，纯容器间调用、不发布端口），全部由根目录的 `docker-compose.yml` 一次性拉起——**不需要**额外配置宿主机 nginx / 宝塔面板。

> 这条部署路径已经完整验证过：本地构建过 `server`/`client` 镜像，起过完整三容器栈，确认 TikHub key 正确注入容器、nginx 正确代理前端页面和 `/api/` 请求、调度器正常抓取入库。

## 📦 环境要求

| 工具 | 版本 | 说明 |
|------|------|------|
| Docker | ≥ 24 | `docker --version` |
| Docker Compose | ≥ v2 | `docker compose version`（无中划线的新版命令） |

服务器配置：**2 核 4G** 比较稳妥（2 核 2G 也能跑，但构建 Next.js 镜像时内存可能吃紧）。

## 🧰 首次部署

```bash
# 1. 克隆仓库
git clone https://github.com/lumos-tiamo/Hot-Spider.git
cd Hot-Spider

# 2. 准备环境变量（生产模板已包含所有真实要填的变量）
cp server/.env.production.example server/.env
vim server/.env
# 至少填：
#   TIKHUB_API_KEY   —— 多平台热点抓取的主数据源，不填的话除 RSS/HackerNews/Reddit
#                        外的来源都会报余额不足/未配置错误
#   OPENAI_API_KEY   —— AI 打分 / 日报生成用

# 3. 启动
docker compose up -d

# 4. 验证
docker compose ps                              # 四个容器都应显示 Up
curl -s http://localhost/ -o /dev/null -w '%{http_code}\n'          # 预期 200 或 307（重定向到 /curated）
curl -s http://localhost/api/health                                  # 预期 {"status":"ok",...}
curl -s http://localhost/api/hotspots | head -c 200                  # 预期真实 JSON 数据
```

SQLite 数据库通过 `./server/data` 挂载到宿主机（容器内路径是 `/app/data`），容器重启/重建都不会丢数据。首次启动会自动跑 `prisma db push`，不需要手动建表。

## 👥 怎么让同事用起来

### 方式一：租一台服务器，团队共享（长期日常使用推荐）

大家访问同一份数据、同一个调度器。阿里云/腾讯云的「轻量应用服务器」最省事，自带公网 IP，2 核 4G 规格常年活动价一年一两百块：

```bash
# 在服务器上重复"首次部署"的四步即可
```

安全组里放行 80 端口，同事直接访问 `http://<服务器公网IP>` 就行，不需要装任何本地环境。

> **想绑域名走 HTTPS？** 大陆服务器绑域名需要先完成 ICP 备案（几天到几周不等）；如果只是给内部同事用，直接用公网 IP 访问是最快路径，域名/HTTPS 可以后续再补——那时候在 `nginx` 容器前再加一层做 TLS 终止即可（比如另起一个 host 级 nginx/Caddy 反代到本机的 80 端口，或者把 `docker-compose.yml` 里 nginx 服务的 `ports` 改绑到 `127.0.0.1:8080:80`，由外层 nginx 转发）。

**⚠️ 默认没有登录鉴权**——只要监听在公网 IP 上，任何知道地址的人都能直接访问、改设置。给团队用的话至少做一件事：
- 云服务商安全组只放行公司出口 IP / VPN 网段；
- 或者在 `nginx.conf` 里给 `location /` 加一段 [`auth_basic`](http://nginx.org/en/docs/http/ngx_http_auth_basic_module.html)。

### 方式二：同事各自本地部署

每人在自己电脑上装 Docker Desktop，重复"首次部署"同样的四步，访问 `http://localhost` 即可。因为只跑在本机、不对外暴露，**不需要额外鉴权**。

**⚠️ 但要注意成本**：抓取默认纯手动（点「立即扫描」才跑一轮，不会自动重复消耗额度）。如果在「设置」页打开「自动扫描」，恢复的是 `@Cron('0 */10 8-23 * * *')`（早 8 点到晚 11 点每 10 分钟一次，凌晨降频到每小时）——而且是**每个运行实例各自轮询**，不是共享一份结果。5 个同事各自本地跑、都打开自动扫描，就是 5 份独立调度器同时打 TikHub，调用量是单机部署的 5 倍。如果大家共用同一个 `TIKHUB_API_KEY`，这个倍数会直接体现在余额消耗速度上。长期高频使用建议走方式一的共享部署，且只在一处打开自动扫描。

## 🐦 Twitter 抓取兜底（可选）

`twitter-scraper` 容器是一个独立于 TikHub 的 Twitter 数据源——基于 `twscrape`（跟 X-Spider 用的同一个库，但账号池完全独立），TikHub 的 Twitter 熔断跳闸或调用失败时自动降级过去。默认关闭，打开方式：

1. 打开前端「设置」页，找到「Twitter 抓取兜底」卡片，开启开关。
2. 每个愿意贡献的同事：用小号登录 x.com，从浏览器 DevTools → Application → Cookies 里复制 `auth_token` 和 `ct0` 两个值，在同一张卡片里填用户名+这两个值提交。
3. 账号池是所有同事共享的（跟部署方式一样，共享服务器 = 共享池子，各自本地部署 = 各自单独一个池子）——池子里账号越多，单个账号被限流/封号的影响就越小。

这个容器本身不需要任何配置就能起来（没注册账号时功能就是空转，不影响其他容器）。小号 cookie 存在 `./twitter-scraper/data/accounts.db`，跟主数据库分开，不走 `update.sh` 的备份流程——账号被封/过期直接在设置页重新提交一次同样的用户名即可修复，不需要额外恢复步骤。

## 🔄 更新到最新代码

```bash
cd Hot-Spider
./update.sh          # 拉最新代码 + 重建变更的容器
./update.sh client    # 只重建前端容器
./update.sh server    # 只重建后端容器
./update.sh nocache   # 无缓存完整重建（慢，但能解决奇怪的缓存问题）
```

`update.sh` 每次都会先把 `./server/data/dev.db` 备份到 `./server/data/backups/`（保留最近 10 份），再 `git pull --ff-only`，最后重建容器。切换容器走的是 Docker 的滚动替换，停机时间是几秒钟级别。

## 🩺 排障

### 容器起不来

```bash
docker compose logs --tail=100 server
docker compose logs --tail=100 client
docker compose logs --tail=100 nginx
```

最常见的原因：`server/.env` 里没填 `TIKHUB_API_KEY`/`OPENAI_API_KEY`，或者 `./server/data` 目录权限不对导致 SQLite 写不进去。

### "Cannot find module @prisma/client"

Prisma Client 是在 Docker 构建阶段生成的，跟宿主机的 libc/OpenSSL 绑定。如果不小心把本地的 `node_modules` 拷进了构建上下文就会出这个问题——**不要**手动拷，让 Docker 自己装依赖；确认 `.dockerignore` 排除了 `node_modules`。

### 磁盘空间不够

```bash
docker system prune -af --volumes    # 清理没用的镜像/卷
ls -lh ./server/data/dev.db          # 看 SQLite 文件大小
ls -lht ./server/data/backups/       # 看轮转备份
```

SQLite 文件大概每 1000 条热点涨 1MB。调度器每天 03:30 会自动清理 30 天前的旧数据。

### 想立刻触发一次扫描

```bash
curl -X POST http://localhost/api/check-hotspots
```

或者点前端「立即扫描」按钮（`HotspotView.tsx` 里的扫描按钮）。这是异步接口，立即返回、后台继续扫描，可以用 `GET /api/scan-status` 轮询进度。

## 🔐 关于密钥

- `server/.env` 已经在 `.gitignore` 里，只有 `.env.example`/`.env.production.example` 两个模板会进 Git，真实 key 不会被提交。
- SQLite 数据库文件（`*.db`）同样被 gitignore，靠 `update.sh` 自动备份，或者手动 `cp ./server/data/dev.db 别处` 做异地备份。

## 📚 相关文档

- [docs/LOCAL_SETUP.md](LOCAL_SETUP.md) —— 不用 Docker 的本地开发环境
- [docs/API_INTEGRATION.md](API_INTEGRATION.md) —— Agent / RSS / REST 接入
- [README](../README.md) —— 项目总览
