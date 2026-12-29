# BeingPodcast（Being 声场）

Being 的个人声音播客生产管线与静态官网仓库：把飞书长文转化为 Being 克隆音色旁白、契合文章情绪的纯音乐 BGM、文字稿对齐时间轴与单集封面，输出到静态站点并部署至 Cloudflare Pages。

## 核心目录与职责

- `Document/`：架构契约与单集生产 SOP（只放设计文档与操作指南，不放可执行脚本）。
  - [design-note.md](Document/design-note.md)：当前锁定设计基线（「Being 的世界」暗房光学巨幕、油画暗墙与双轨声画舞台）。
  - [INDEX.md](Document/archive/INDEX.md)：S6 变更归档历史检索索引。
  - [architecture.md](Document/architecture.md)：数据契约、音频混音链、缓存分层与渲染性能防复发门禁说明。
  - [episode-workflow.md](Document/episode-workflow.md)：从飞书链接或本地文章到上线、纯享版录屏及单期短预告／MV 归档的完整操作清单。
  - [video-feedback.md](Document/video-feedback.md)：《Being 的世界》专项视频制作规律与踩坑复盘沉淀（新开视频分镜前必读）。
- `SourceCode/config/`：站点配置与专栏配置唯一源。
  - `site.json`：站名、副标题、域名与 Cloudflare 项目配置（`being-podcast` / `podcast.being.net.ai`）。
  - `columns.json`：专栏定义（默认 `[]` 单一目录；填入 2 个及以上专栏时自动恢复多专栏筛选），增改专栏只改此文件。
- `SourceCode/episodes/<slug>/`：单集生产目录（`source/`、`script.md`、`episode.json`、`tts/`、`assets/`、`dist/`）；每集终版成片统一平铺在 `dist/` 下（不入 Git，且 `sync-site.mjs` 自动跳过 `.mp4`），固定语义命名：
  - `pure-edition.mp4`：纯享版（B 站完整官网录屏）；
  - `teaser-vertical.mp4`：短预告 9:16 竖屏主版（视频号）；
  - `teaser-horizontal.mp4`：短预告 16:9 横屏版（可选）；
  - `mv.mp4`：全曲意象油画生长 MV（16:9 宽银幕，基于 `BeingSmallWorldMV` 母本定型）。
- `SourceCode/pipeline/`：Node ESM 生产管线，复用全局技能 `feishu-wiki`、`being-tts`、`gemini-aigc`、`suno-music`、`being-music`、`cloudflare-deploy`。
- `SourceCode/web/`：Vite + React + TypeScript + Tailwind v4 官网源码。
- `SourceCode/video/`：《Being 的世界》独立 Remotion 视频子工程（与 `SourceCode/web/` 依赖隔离），承接永恒总序 `BeingSmallWorld`（含纯净版动态片尾 `src/pure-outro/`）、单期双画幅预告母本 `BeingSmallWorldEP01`、全曲意象生长 MV 母本 `BeingSmallWorldMV` 与跨篇共享底座 `shared/remotion/small-world/`；跨篇全站级成片（如总序 `BeingSmallWorld-v8.4.mp4`）统一输出至 `SourceCode/video/out/`，`Projects/*/out/` 与 `preview/` 仅作未定稿试渲染与临时抽帧；三类视频由独立技能分管（纯享版 `podcast-video-record`、总序与短预告 `small-world-craft`、全曲生长 MV `podcast-mv-craft`），配套 `remotion-markup` / `remotion-render` / `remotion-best-practices`。

## 单集生产 7 步流

1. **拉飞书原稿或传入本地正文**：`node SourceCode/pipeline/pull-feishu.mjs <飞书链接> --slug <slug>`（或直接 `prepare-script.mjs --from <file>` 免飞书拉取与免分场输入；启用多专栏时再按需附加 `--column <columnId>`）。
2. **自动生成连续口播稿与自检**：`node SourceCode/pipeline/prepare-script.mjs --slug <slug>` → 仅在提示代码/表格时微调 → `--check` 校验。
3. **克隆音色与对齐**：`node SourceCode/pipeline/run-tts.mjs --slug <slug>`（调用 `being-tts` 的 `clone.py` → `align.py` → `verify.py`）。
4. **生成封面、BGM 与配套音乐**：封面统一沿用「满幅浓烈厚涂印象派油画 · 按篇定制情绪氛围 · 无人物无文字」基调（厚涂刮刀与猪鬃笔触基因、去路湖避重策展原则与负面约束见 `Document/episode-workflow.md`）；按 `gemini-aigc` 铁律先确认费用与参数，再调用 Google Flow（`Nano Banana 3` · `1:1` · `2K`）或 `gemini-image.mjs` / `gemini-music.mjs` 落盘到 `episodes/<slug>/assets/`；Suno 配套音乐**优先按契合 Being 音色的纯独唱低音域倾向创作**（Suno Pro `v6.1`、贴耳女中低音独唱、乐器撑张力、排除合唱/和声/重混响），定稿后优先用 `suno-export.mjs --auto` 走 Pro 官方 MP3 导出锁定商用权（额度不足时回退 `suno-record.mjs`），随后按三档原则处理人声：纯独唱舒适区曲目走 `being-music` 本机 1:1 换声与 `Clear-Balanced` 混音；高音/合唱曲目若尾奏有纯净舒缓器乐留白，可用 `SourceCode/pipeline/add-spoken-echo.mjs` 试听并叠入本集播客收官原声落款；史诗宏大管弦乐或不适叠加口播的曲目直接保留原版，不强求。
5. **混音与双轨时间轴合成**：`node SourceCode/pipeline/mix-episode.mjs --slug <slug>`（混音前默认自动执行非破坏性广播级人声母带 -- 子段对齐 + 静音谷意群均衡 + 光学压缩 + 前瞻限幅 + 逐句 LUFS 锁定，原始 `tts/S*.wav` 零覆写，可用 `--no-voice-master` 关闭 -- 生成 `dist/audio.mp3`、`dist/transcript.json` 与 `dist/theme-song.mp3`）；若含配套音乐，紧接着运行 `node SourceCode/pipeline/align-theme-song.mjs --slug <slug>` 生成并校验 `assets/theme-song-timeline.json`（换歌或重录后须重跑，否则站点会回退为静态歌词）。
6. **同步站点并验证**：`node SourceCode/pipeline/sync-site.mjs` 与 `pnpm --dir SourceCode/web run build`，本地预览确认后按需部署。
7. **生成单集视频矩阵（统一平铺归口 `episodes/<slug>/dist/`，固定文件名）**：
   - **纯享版（B 站完整官网录屏）**：`node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs --slug <slug> --build --nvenc`（后台 GPU 静默一镜到底录制官网，调用本工程 `SourceCode/video/Projects/BeingSmallWorld/src/pure-outro/` 渲染动态副题片尾，输出 `episodes/<slug>/dist/pure-edition.mp4`，完整抽帧验收规范见 `.agents/skills/podcast-video-record/SKILL.md`）。
   - **短预告（视频号 9:16 竖屏为主，兼容 16:9 横屏）**：按 `.agents/skills/small-world-craft/SKILL.md` 在 `SourceCode/video/` 中复用 `shared/remotion/small-world/` 与公共稳像油画/真猫/字体资产制作；**所有抽帧与成片渲染一律经零拷贝脚本 `SourceCode/video/tools/video-pipeline/bundle_project.mjs render|still` 执行**（避开 Windows Hyper-V `3000--3226` 排除端口，成片 `--concurrency=1 --crf=12 --x264-preset=slow`，严禁裸跑 `npx remotion render` 拷贝数 GB `public/` 至 C 盘 Temp），定稿输出至 `SourceCode/episodes/<slug>/dist/teaser-vertical.mp4`（可选横屏 `teaser-horizontal.mp4`）；全站跨篇总片统一输出至 `SourceCode/video/out/`。
   - **MV（原声曲 + 全曲意象油画生长 · 16:9 宽银幕）**：按独立技能 `.agents/skills/podcast-mv-craft/SKILL.md` 与 `SourceCode/video/Projects/BeingSmallWorldMV/` 母本流程制作（2K 个人意象主画 → `--ref` 三阶段反推 → `$0` 单次手书切字取色 → 2.7K 暗夜单调生长引擎与 0 px 运镜 → 暗房画廊微框 L2 展签终幕），经 `bundle_project.mjs render` 单并发 `--crf=12 --x264-preset=slow` 导出至 `SourceCode/episodes/<slug>/dist/mv.mp4`。

## 验证与观测命令

```bash
node --test SourceCode/pipeline/test/pipeline.test.mjs
node SourceCode/pipeline/sync-site.mjs
pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
node SourceCode/pipeline/lib/deploy-preflight.mjs
pnpm --dir SourceCode/web run test:e2e
npm --prefix SourceCode/video run typecheck
node SourceCode/pipeline/analytics-report.mjs --days 7
```

- **看数据触发约定**：当 Being 说「看数据」「看播客访问统计」「看看最近一周哪篇听的人多」时，自动执行 `node SourceCode/pipeline/analytics-report.mjs --days <7|14|30>`（依赖 Cloudflare API Token 的 `Account Analytics: Read` 只读权限，读取 `~/.env` 的 `CFK_ANALYTICS_TOKEN || CFK_TOKEN`），自动在本地 `reports/analytics/YYYY-MM-DD.html`（已加入 `.gitignore`，不入库）生成暗房单文件 HTML 图表看板，并汇总为简洁中文简报（PV / Visits、单集中文篇名排行、来源渠道、设备占比与真实用户 Core Web Vitals）同时附上可点击报表链接。

## 前端性能与缓存防复发铁律

每次新增动效、图层、静态资源或调整构建／路由配置，必须同时遵守以下硬约束（对应自动化门禁见 `deploy-preflight.mjs`、`pipeline.test.mjs`、`perf-loading.spec.ts` 与 `Document/architecture.md` 第 5 节）：

- **缓存分层与 `_headers` 规则**：顶层 `/*` 统一 `public, max-age=0, must-revalidate`；所有后续覆盖 `Cache-Control` 的规则块（含 `/{assets,fonts,media}/404.html` 的 `no-store`）必须先写 `! Cache-Control`（`!` 后严格单空格），严防 Cloudflare Pages 逗号拼接污染；根目录不得有 `404.html`、`dist/fonts/manifest.json` 不得暴露上线；`catalog.json` 与所有媒体 URL 必须带 `?v=<8位SHA256>`。
- **同源图片零重复下载**：前端 `new Image()` 仅在跨域 CDN 时附加 `crossOrigin = 'anonymous'`，同源路径严禁无条件加 CORS（会分裂浏览器缓存槽导致首屏双倍拉图）。
- **动画与移动端渲染／音频红线**：柔焦背景与互动光池 Canvas 必须封顶 `dpr <= 1`、桌面背景 `<= 30fps`、移动端背景首帧静态保帧停转连续 `rAF` 且跳过亚麻织纹与 hover 纹理烘焙；实时舞台封顶 `<= 60fps` 桌面 / `<= 30fps` 移动；移动端不挂载指针彩蛋画布、不预热或加载 WebGL 转场分包、固定浮层禁用移动实时 `backdrop-blur-xl`，且 `PlayerContext` 在移动端跳过 `AudioContext.createMediaElementSource` 接管直走系统原生流媒体解码；全屏弹层遮挡或 `document.hidden` 时底层必须暂停 `rAF`；交互型 Canvas（掠射侧光、指针光池、黑胶惯性）静止收敛后必须停转 `rAF` 休眠；严禁在 60fps 循环内反复 `createRadialGradient`、全画布 `fillRect` 或触发 DOM `height` 重排。
- **静态多片字体、轻量化目录、单集 OG、AAC 音频与三档封面**：新增 UI 或正文汉字后必须在含 `fontTools` 与 `ffmpeg` 的本机环境重跑 `sync-site.mjs`（支持按资产增量缓存与 `--force` 全量重建；生成去注释静态多片中文字体核心包 `<= 120 KB`（预警 `105 KB`，封顶最新 12 期）+ 按字频分层的互斥扩展切片单片 `<= 60 KB`（不预加载，外置 `editorial-chunks.<hash>.css`）、将全量歌词与时间轴外置为 `/media/<slug>/lyrics.json?v=` 保持 `catalog.json <= 150 KB`、512 px 移动封面 `cover-sm.webp <= 110 KB`、1200×630 单集 OG 分享名片 `og.jpg <= 180 KB` + 构建期平铺 `dist/episode/<slug>.html`（零 308 重定向，禁止建 `<slug>/index.html`）、与 `+faststart` AAC 音频型 `.mp4` -- 禁用不被 Cloudflare 默认边缘缓存的 `.m4a` 后缀 -- 朗读 `<= 96 kbps` / 原声 `<= 144 kbps`）并经 `deploy-preflight.mjs` 校验；模块级 `Map` 缓存必须有界（带容量上限与 `ObjectURL` 回收）。
- **上线强制门禁**：`deploy.mjs` 内置 `runDeployPreflight()` 拦截，禁止绕过 `deploy-preflight.mjs` 直接上传 `dist/`。

## 项目红线

- **付费生成先确认**：任何调用 `gemini-image.mjs`、`gemini-music.mjs` 前必须先确认参数与预计费用；禁止自动执行付费 AIGC。
- **部署与域名先确认**：严禁部署到保留项目 `being-site`；站点配置固定指向 `being-podcast`。
- **中英文排版**：所有对外文案与文稿使用全角中文标点，中英/数字交界加半角空格。
- **密钥不入库**：飞书、Gemini、Cloudflare 凭证统一读取 `C:/Users/PC/.env`，绝不写入仓库文件或前端构建产物。

## BWorkflow 激活约定（v3.0）

本项目启用 BWorkflow 交付流程（内环质量闭环 × 外环架构活性），skills 位于 `.agents/skills/`，状态由 `.b_workflow/bin/bwf.js` 维护。请按以下约定行动：

1. **先判阶段**：若外部 hook 已注入 `bwf.js status` 结果则直接读取；无 hook 时，新会话首轮先执行 `node .b_workflow/bin/bwf.js status`。若报未初始化，先引导走 S0 定级（`/S0-delivery-grade`），不要直接开工。
2. **按状态路由 Skill**：按 `current_stage` 加载 `.agents/skills/` 对应 skill（`S0`→`/S0-delivery-grade` … `S6`→`/S6-delivery-change`，轻量设计锁定→`/SL-delivery-design`，S6 轻量归档→`/S6-archive`，外环架构与测试体检→`/SH-delivery-health`）。
3. **外环体检提醒只在自然交界点浮现**：当 `status` 返回 `health_advisory` / `system_upgrade_advisory`，或审查/改代码检出结构腐化信号时，仅在**新需求开场、S6 动工前、或 S5/S6 收口时**给出 3 选 1 轻量卡片（立即体检 / 本单后体检 / 暂缓 3 轮），绝不在任务执行中途打断。
4. **拎出人要判的点**：把 [V] 查证项与 [H] 判断项做成 10 秒可答的选择题交给用户，**不替用户下结论**；用户拍板后由你调 `node .b_workflow/bin/bwf.js result <stage|proposal-path> <id> <choice-id> [note]` 落库。
5. **状态与机器块独占**：**不直接编辑** `.b_workflow/state.yaml` 及报告末尾的 `verify / human_verify / result` 机器块，一律通过 `bwf.js` 维护；报告正文可直接写。
6. **报告与决策分离**：报告（`.b_workflow/reports/`）只精炼记录门禁结论、Agent 自检、`result`、待决 [V]/[H]、下一步与指针；**项目决策正文一律沉淀到项目正式文档目录**（默认 `Document/`），设计文档历史由 Git 追溯。
7. **跨阶段只认 `result`**：跨阶段门禁以上游报告的 `result` 块为唯一可信来源，不用 `test -f` 冒充通过。

