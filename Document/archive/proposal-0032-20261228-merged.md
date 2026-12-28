# proposal-0032 每期独立 OG 分享卡片、本地断点续听与 Cloudflare Web Analytics 观测体系（Type-B）

## 背景与目标

`proposal-0031`（EP 大容量扩容第一期）已顺利上线 `podcast.being.net.ai`。在底座稳固之后，聚焦听众分享、回访收听与作者运营观测三处高频痛点，一次补齐纯静态暗房体验的最后几块关键拼图：

1. **分享链接千篇一律**：`BrowserRouter` SPA 下的 `/episode/<slug>` 当前全数回落根目录 `index.html`，微信、飞书、Telegram、X 等平台抓取到的都是全站默认标题与旧版「Being 声场」`og-cover.png`；且直达旧期链接时，页面 `<head>` 仍会预加载首页最新一期封面。
2. **听播客缺乏续听记忆**：`PlayerContext` 目前仅在内存记录进度，刷新页面后朗读进度、倍速、音量与循环模式全部归零，且静默切篇还会把目标篇进度重置为 `0`。
3. **上线后缺乏隐私友好的流量与性能观测**：缺少零 Cookie、低开销的真实用户访问量、来源渠道、单篇热度与 Core Web Vitals 观测，也缺少管理者在对话中一键喊 Agent 查数的工具入口。

---

## 动工前引导（三问罗盘）

1. **层次纯不纯？**
   - 全部属于展示层分享体验、客户端本地续听状态与外围只读观测工具，不混入音频母带重构、字体分片重写或大媒体迁 R2，边界干净。
2. **半径合不合理？**
   - 纵向贯穿「离线构建生成 OG 图与静态页 → 前端 `lib/playbackStorage.ts` 与播放状态水合 → 门禁校验与 CLI 查数工具」，零新增第三方 npm 依赖，复用现有 Python Pillow、自托管 Noto Serif SC 源字体、`deploy-preflight.mjs` 与 `PlayerContext`；严格遵守 `arch-gates.mjs` 单向依赖约束（新增 `lib/playbackStorage.ts` 不反向依赖 `context/` 或 `components/`）。
3. **不动哪里？**
   - 不改动 `mix-episode.mjs`、`voice-master.mjs` 与任何 `SourceCode/episodes/*/dist/*.mp3` 母版及歌词时间轴校验；
   - 不改动 `font-optimize.mjs` 分片策略（仅同步重跑确保新增少量 UI 汉字纳入核心包）；
   - 不改动 `SourceCode/video/` 视频子工程、不修改 `C:\Users\PC\.env`；
   - **充分本地测试与视觉验收前，不执行线上部署与 `git push`**。

---

## 变更范围与技术方案

### 1. 每期独立 OG 分享卡片 + 全站 `og-cover.png` 翻新 + 单篇复制链接

- **新增 `SourceCode/pipeline/lib/og-image.mjs`**：
  - 复用本机 Python Pillow 与项目源中文字体（Noto Serif SC）生成每期 **`1200×630` 暗房油画名片 `og.jpg`**（`JPEG quality=88, progressive=True`，单张预算 `<= 180 KB`）：深曜暗房取色渐变底 + 左侧完整正方形油画真迹画框（零裁切）+ 右侧香槟金期号、衬线单集标题、副歌代表句/简短导语与 `podcast.being.net.ai` 落款；兼顾微信转发小图与飞书 / X / Telegram 1.91:1 大横卡。
  - 提供全站默认 `SourceCode/web/public/og-cover.png`（`1200×630`）生成器，将旧版「Being 声场」翻新为「Being 的世界 · BEING'S SMALL WORLD」暗房视觉。
- **`SourceCode/pipeline/sync-site.mjs`**：
  - 在 `prepareEpisodeWebFiles()` 中将每期 `og.jpg` 纳入按资产增量缓存（缺 `og.jpg` 时自动单补，不重复转码既有音频与 WebP 封面）；
  - 为 `og.jpg` 计算 8 位 SHA-256 指纹并在 `catalog.json` 的单集记录中新增 `ogImageUrl`（如 `/media/<slug>/og.jpg?v=xxxxxxxx`）；`types/podcast.ts` 同步增加可选字段 `ogImageUrl?: string`。
- **`SourceCode/web/vite.config.ts`**：
  - 在 `closeBundle` 钩子中，读取编译完成的 `dist/index.html` 与 `public/data/catalog.json`，为每期生成**平铺静态 HTML 文件 `dist/episode/<slug>.html`**（不建 `<slug>/index.html` 子目录，利用 Cloudflare Pages Pretty URLs 对 `/episode/<slug>` 直接返回 `HTTP 200` 且零 `308` 尾斜杠重定向，同时自动命中 `_headers` 首条 `/*` 的 `max-age=0, must-revalidate`）；
  - 每期 HTML 精准替换 `<title>`、`canonical`、`description`、`og:type`（`article`）、`og:url`、`og:title`、`og:description`、`og:image`（完整 `https://podcast.being.net.ai/media/<slug>/og.jpg?v=...`）、`og:image:type`（`image/jpeg`）、`og:image:width/height`、`twitter:*` 与 `<meta itemprop="image">`，同时将 `<head>` 中的封面 `<link rel="preload" as="image">` 替换为**当期自己的 `cover-sm.webp` / `cover.webp`**，消除单集直达时白预加载首页最新期封面的浪费。
- **`SourceCode/web/src/pages/SpreadReaderPage.tsx`**：
  - 顶栏右侧「熄灯听画」旁新增一枚克制的「复制链接」图标按钮（复用 `copyTextToClipboard`），一键复制规范短链 `https://podcast.being.net.ai/episode/<slug>` 并以短暂勾号反馈。
- **`SourceCode/pipeline/lib/deploy-preflight.mjs`**：
  - 新增 OG 校验：每期必须生成 `dist/episode/<slug>.html`，内含与当期匹配的 `og:title`、`og:url`、`og:image` 与 `catalog.json?v=` 指纹；对应 `dist/media/<slug>/og.jpg` 物理存在、哈希匹配且 `<= 180 KB`；同步校验 `dist/og-cover.png` 存在。

### 2. 本地断点续听与听众偏好持久化

- **新增 `SourceCode/web/src/lib/playbackStorage.ts`（纯工具层）**：
  - 统一收口到单键 `being_podcast_playback_v1`（`version: 1`），所有 `localStorage` 读写包裹 `try/catch`，兼容无痕模式或禁存储 WebView；
  - 持久化内容：
    - `narrationPositions`：各期朗读断点 `{ time, duration, updatedAt }`（最多保留最近 50 期 LRU）；
    - `lastNarrationSlug`：最近一条有效未听完朗读记录索引；
    - `prefs`：听众偏好（`playbackRate`、`musicLoopMode`、`volume`）；
    - **原声音乐（`music`）明确不跨刷新续播**，仅保持当前会话内存记忆。
  - 防烦人边界规则：
    - 开头 `< 5s` 不记为有效断点；
    - 距结尾 `< 15s`、进度 `>= 96%` 或触发 `ended` 时自动清除该期断点（下次从头播放，绝不卡在片尾 Slogan 前）；
    - 点击续播时在保存点基础上自动微退 `2s`（`Math.max(0, saved - 2)`）接上语境。
- **`SourceCode/web/src/context/PlayerContext.tsx`**：
  - 初始化时静默水合偏好与朗读断点；绝不自动调用 `audio.play()`，绝不提前加载音频（守住 `perf-loading.spec.ts` 首屏零音频请求红线）；
  - 播放中每 4 秒节流落盘，`pause` / `seek` / `ended` / `visibilitychange(hidden)` / `pagehide` 即时落盘；
  - 修正 `selectEpisode()` 与 `loadEpisodeOnly()`：静默切篇时保留目标篇已存朗读断点（不再强行归零），并将 `currentTime` 静默对齐断点刻度；
  - 向消费端暴露只读进度查询与操作接口（`getSavedNarrationProgress(slug)`、`lastResumableNarration`、`restartEpisodeNarration(episode)`、`clearNarrationProgress(slug)`）。
- **克制融入暗房美学的三处 UI 触点**：
  - **`UnifiedTrackConsole.tsx`**：进入存在有效朗读断点的单篇时，2px 象牙白进度丝线静默停于断点刻度、主按钮亮出「`继续朗读 · mm:ss`」，旁附一枚极轻的「重头」小按钮一键从 `00:00` 播放；
  - **`CinemaEntrancePage.tsx`**：首页默认仍聚焦最新一期不抢第一视觉；仅当本地存在未听完的最近朗读断点且当前未播放音频时，于左下/底部浮现一枚可关闭的暗房细胶囊（如「`续听 NO.06 · 04:12`」），点击直达对应单篇并从断点微退 2 秒续播；
  - **`AlbumSleeveCard.tsx`（`/worlds` 展墙）**：对有未听完朗读断点的单集卡片，在封面下缘 / 底部信息区呈现一条极细的 `2px` 暗金进度丝线（`width` 走 GPU `transform: scaleX`），静默标示收听进度。

### 3. Cloudflare Web Analytics 构建期条件注入

- **`SourceCode/config/site.json` & `SourceCode/web/src/types/podcast.ts`**：
  - 新增可选公开字段 `cfAnalyticsToken`（默认 `""`；这是 Cloudflare Web Analytics 公开前端采集标识，非密钥，可安全留存于 `site.json`；与 Cloudflare Pages 后台自动注入严格二选一，避免双倍上报）。
- **`SourceCode/web/vite.config.ts`**：
  - 仅在生产构建且解析到非空 `cfAnalyticsToken`（优先 `VITE_CF_ANALYTICS_TOKEN` 环境变量，缺省读 `site.json`）时，在 `dist/index.html` 与所有 `dist/episode/<slug>.html` 的 `</body>` 前注入：
    `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"<token>","spa":true}'></script>`；
  - 本地 `vite dev` 与未配置 token 的测试构建零注入、零外网请求干扰。
- **`SourceCode/pipeline/lib/deploy-preflight.mjs`**：
  - 若 `site.cfAnalyticsToken` 非空，校验 `dist/index.html` 与所有 `dist/episode/<slug>.html` 均精确包含 1 次 `beacon.min.js` 与匹配 token。

### 4. 管理者对话式查数工具（`SourceCode/pipeline/analytics-report.mjs`）

- 新增纯只读 CLI 脚本 `SourceCode/pipeline/analytics-report.mjs`：
  - 支持 `--days <7|14|30>`（默认 `7`）、`--host <domain>`（默认读 `site.json` 的 `cfDomain`）、`--json`；
  - 优先读取 `CFK_ANALYTICS_TOKEN || CLOUDFLARE_ANALYTICS_TOKEN || CFK_TOKEN || CLOUDFLARE_API_TOKEN` 与 `CFK_ACCOUNT_ID || CLOUDFLARE_ACCOUNT_ID`（环境变量优先，缺省读 `~/.env`，绝不回显密钥）；
  - 调用 Cloudflare 官方 GraphQL Analytics API 查询 `rumPageloadEventsAdaptiveGroups` 与 `rumWebVitalsEventsAdaptiveGroups`，并将线上 `/episode/<slug>` 路径自动关联本地 `catalog.json` 映射为「`NO.xx 篇名`」，清晰汇总：
    1. 总页面浏览量（PV）与独立会话估算（Visits）及逐日趋势；
    2. 单篇人气排行（中文标题 + 期号 + PV）；
    3. 来源渠道 Top（微信、飞书、主站、搜索引擎、直接访问）；
    4. 设备类型占比（移动 / 桌面）与真实用户 Core Web Vitals（LCP / INP / CLS / TTFB 中位数与 P75）；
  - 若当前 Token 缺少 `Account Analytics: Read` 权限，返回清晰精准的 3 步授权引导，不抛晦涩堆栈。
- **`AGENTS.md`**：在常用命令区补充「看数据 / 看播客访问统计」触发约定，后续 Being 在对话中直接说「看数据」即由 Agent 自动执行 `analytics-report.mjs` 并汇报。

---

## 验收方式（L2 跨模块契约 + 完整视觉自检，测绿后再另行决定上线）

1. **离线管线与门禁单测**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 全绿（新增 OG 图片生成、增量缓存、`dist/episode/<slug>.html` 生成与 preload 精准替换、CF Analytics 条件注入、`deploy-preflight.mjs` OG 与 Analytics 门禁、以及 `analytics-report.mjs` 离线聚合与权限报错格式化单测）；
2. **同步、类型检查、生产构建与门禁**：
   - `node SourceCode/pipeline/sync-site.mjs`（确认首跑生成全部 9 期 `og.jpg` 与更新字体核心包，复跑秒级增量命中）；
   - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`；
   - `node SourceCode/pipeline/lib/deploy-preflight.mjs` 与 `node SourceCode/pipeline/lib/arch-gates.mjs` 全绿；
3. **Playwright 真实浏览器全量 E2E 回归**：`pnpm --dir SourceCode/web run test:e2e` 全绿（归并进现有 `perf-loading.spec.ts` / `player-mobile.spec.ts`：覆盖断点保存 → 刷新恢复 → 首页续听细胶囊点击续播 → 展墙 2px 进度丝线 → 单篇首屏零音频预加载且显示「继续朗读」→ 播完清空断点 → 偏好刷新保留 → 单篇复制链接）；
4. **亲自读图视觉验收**：实看翻新后的 `public/og-cover.png`、抽检 3 期风格各异的 `og.jpg` 名片（含长标题与深浅油画），并渲染截取桌面/移动端的首页续听胶囊、展墙进度线与单篇续听控台真实截图确认暗房美感；
5. **只读代码审查与文档同步**：审查全量 diff 记录 `review-verdict: pass`，同步更新 `Document/architecture.md`、`Document/design-note.md`（若涉及页面触点）与 `AGENTS.md`；**全部验绿后停在本地汇报，等 Being 确认并补齐 `cfAnalyticsToken` 后再上线**。

---

## Agent 自检

- **地板分类**：`Type-B`（扩展 `catalog.json` 可选字段、`dist/episode/<slug>.html` 产物契约、本地续听状态契约与只读观测脚本，零破坏现有契约与零新增第三方 npm 依赖）。
- **权限前置实测**：已只读探测当前 `~/.env` 的 `CFK_TOKEN` -- 令牌有效且具备 Pages 部署权限，但 GraphQL Analytics API 返回 `authz`（缺少 `Account Analytics: Read`），RUM 站点列表返回 `403`（缺少 `Account Settings: Read`）。不影响本地编码与全链路测试，上线查数前按指引追加只读权限即可。

---

## 代码审查

只读复核本提案全部 19 处新增与修改文件（新增 `SourceCode/pipeline/lib/og-image.mjs`、`SourceCode/pipeline/lib/episode-html.mjs`、`SourceCode/pipeline/analytics-report.mjs`、`SourceCode/web/src/lib/playbackStorage.ts`；修改 `SourceCode/config/site.json`、`SourceCode/pipeline/sync-site.mjs`、`SourceCode/pipeline/lib/deploy-preflight.mjs`、`SourceCode/pipeline/test/pipeline.test.mjs`、`SourceCode/web/index.html`、`SourceCode/web/public/og-cover.png`、`SourceCode/web/vite.config.ts`、`SourceCode/web/src/types/podcast.ts`、`SourceCode/web/src/context/PlayerContext.tsx`、`SourceCode/web/src/components/UnifiedTrackConsole.tsx`、`SourceCode/web/src/components/AlbumSleeveCard.tsx`、`SourceCode/web/src/pages/CinemaEntrancePage.tsx`、`SourceCode/web/src/pages/SpreadReaderPage.tsx`、`SourceCode/web/src/pages/WorldsGalleryPage.tsx`、`SourceCode/web/e2e/perf-loading.spec.ts`、`Document/architecture.md`、`Document/design-note.md`、`AGENTS.md`；`git diff --check` 零空白异常，未触碰既有未提交文件与音频母版）：

1. **每期独立 OG 分享卡片与零 308 静态入口**：`og-image.mjs` 采用独立 RGBA 透明叠加层与标点感知断行离线产出全部 9 期 1200×630 暗房油画名片 `og.jpg`（均 `< 180 KB` 且纳入 `sync-site.mjs` 增量缓存，复跑 9/9 复用），并经无头 Chrome 复用「关于」弹层原版手写白墨矢量「Being 的世界」、TIASAILE 紫金猫耳星球月白瓷釉徽章、内联自托管思源宋体与 `Cormorant Garamond` 拉丁衬线及印象派光影厚涂笔触画布翻新全站 `public/og-cover.png`；`vite.config.ts` 仅输出平铺 `dist/episode/<slug>.html`（阻断目录式 `<slug>/index.html` 308 跳转），同步替换当期 `og:*` / `twitter:*` / `itemprop` 与当期封面 `preload`；`vite preview` 实测 `/episode/ep-06-gentle-expectation` 直接返回 `HTTP 200`。
2. **本地断点续听与暗房克制露出**：`playbackStorage.ts` 严格遵守 `arch-gates.mjs` 单向分层，统一收口于单键 `being_podcast_playback_v1`（读写全包 `try/catch`、最多 50 期 LRU、前 5 秒忽略、尾 15 秒 / 96% / 完播清零、冷恢复微退 2 秒、原声音乐不跨刷新续播）；`PlayerContext` 修正静默切篇不再误清朗读断点且严守首屏零音频预加载与绝不自动播放铁律；首页续听细胶囊、展墙 2px 暗金细进度丝线、单篇控台「继续朗读 · mm:ss」与「重头」按钮均已完成桌面 1440×900 与移动 390×844 真实生产截图审阅，零溢出且暗房气质统一。
3. **Cloudflare Web Analytics 与管理者查数工具**：实测注入 `VITE_CF_ANALYTICS_TOKEN` 后 `dist/index.html` 与 `dist/episode/*.html` 均精确包含 1 次 `beacon.min.js`（空 token 零注入、已还原干净构建）；`analytics-report.mjs` 完成离线聚合/中文篇名映射/Core Web Vitals 换算单测，并在真实权限不足环境下输出清晰 30 秒授权步骤且使用 `process.exitCode` 干净退出。
4. **全链路自动化验证**：
   - `node --test SourceCode/pipeline/test/pipeline.test.mjs`：**53/53 全绿**；
   - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`：零错误通过；
   - `node SourceCode/pipeline/lib/deploy-preflight.mjs` 与 `node SourceCode/pipeline/lib/arch-gates.mjs`：**0 违规全绿**（核心字体 102 KB + 5 切片最大 49 KB，catalog 13.9 KB）；
   - `pnpm --dir SourceCode/web run test:e2e`：Playwright Chrome **23/23 全绿**。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: bworkflow-exists Document/changes/proposal-0032.md
  - id: regression
    desc: L2 跨模块契约、类型检查、生产构建、部署门禁与端到端回归通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build && node SourceCode/pipeline/lib/deploy-preflight.mjs && pnpm --dir SourceCode/web run test:e2e
  - id: arch-gates
    desc: 结构防回流门禁通过（解析 bworkflow.yaml 的 verify.S4['arch-gates']；未配置自动跳过）
    run: bworkflow-arch-gates
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0032.md','utf8')) ? 0 : 1)\""
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0032（每期独立 OG 分享卡片 + 本地断点续听 + Cloudflare Web Analytics 条件注入与对话式查数脚本，Type-B）？
    options:
      - id: pa-approve
        choice: 批准完整方案（含对话式查数脚本）并开始实施与本地全链路测试
        status: pass
      - id: pa-revise
        choice: 调整范围或细节
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂缓或取消本提案
        status: fail
        note: 原因
result:
  proposal-status:
    status: merged
    choice: merged
    note: ""
    by: machine
  archive-completed:
    status: pass
    choice: merged
    note: 已归档到 Document\archive\proposal-0032-20261228-merged.md
    by: machine
  proposal-exists:
    status: pass
    choice: passed
    note: ""
    by: machine
  regression:
    status: pass
    choice: passed
    note: ""
    by: machine
  arch-gates:
    status: pass
    choice: passed
    note: ""
    by: machine
  code-review-passed:
    status: pass
    choice: passed
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0032 完整方案（含对话式查数脚本）
    by: user
    choice_text: 批准完整方案（含对话式查数脚本）并开始实施与本地全链路测试
```

<!-- END_BWF_STATE -->
