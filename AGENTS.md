# BeingPodcast（Being 声场）

Being 的个人声音播客生产管线与静态官网仓库：把飞书长文转化为 Being 克隆音色旁白、契合文章情绪的纯音乐 BGM、文字稿对齐时间轴与单集封面，输出到静态站点并部署至 Cloudflare Pages。

## 核心目录与职责

- `Document/`：架构契约与单集生产 SOP（只放设计文档与操作指南，不放可执行脚本）。
  - [design-note.md](Document/design-note.md)：当前锁定设计基线（「Being 的世界」暗房光学巨幕、油画暗墙与双轨声画舞台）。
  - [INDEX.md](Document/archive/INDEX.md)：S6 变更归档历史检索索引。
  - [architecture.md](Document/architecture.md)：数据契约、音频混音链、缓存分层与渲染性能防复发门禁说明。
  - [episode-workflow.md](Document/episode-workflow.md)：从飞书链接或本地文章到上线的完整 6 步操作清单。
- `SourceCode/config/`：站点配置与专栏配置唯一源。
  - `site.json`：站名、副标题、域名与 Cloudflare 项目配置（`being-podcast` / `podcast.being.net.ai`）。
  - `columns.json`：专栏定义（默认 `[]` 单一目录；填入 2 个及以上专栏时自动恢复多专栏筛选），增改专栏只改此文件。
- `SourceCode/episodes/<slug>/`：单集生产目录（`source/`、`script.md`、`episode.json`、`tts/`、`assets/`、`dist/`）。
- `SourceCode/pipeline/`：Node ESM 生产管线，复用全局技能 `feishu-wiki`、`being-tts`、`gemini-aigc`、`suno-music`、`being-music`、`cloudflare-deploy`。
- `SourceCode/web/`：Vite + React + TypeScript + Tailwind v4 官网源码。

## 单集生产 6 步流

1. **拉飞书原稿或传入本地正文**：`node SourceCode/pipeline/pull-feishu.mjs <飞书链接> --slug <slug>`（或直接 `prepare-script.mjs --from <file>` 免飞书拉取与免分场输入；启用多专栏时再按需附加 `--column <columnId>`）。
2. **自动生成连续口播稿与自检**：`node SourceCode/pipeline/prepare-script.mjs --slug <slug>` → 仅在提示代码/表格时微调 → `--check` 校验。
3. **克隆音色与对齐**：`node SourceCode/pipeline/run-tts.mjs --slug <slug>`（调用 `being-tts` 的 `clone.py` → `align.py` → `verify.py`）。
4. **生成封面、BGM 与配套音乐**：封面统一沿用「满幅浓烈厚涂印象派油画 · 按篇定制情绪氛围 · 无人物无文字」基调（厚涂刮刀与猪鬃笔触基因、去路湖避重策展原则与负面约束见 `Document/episode-workflow.md`）；按 `gemini-aigc` 铁律先确认费用与参数，再调用 Google Flow（`Nano Banana 3` · `1:1` · `2K`）或 `gemini-image.mjs` / `gemini-music.mjs` 落盘到 `episodes/<slug>/assets/`；Suno 配套音乐**优先按契合 Being 音色的纯独唱低音域倾向创作**（Suno Pro `v6.1`、贴耳女中低音独唱、乐器撑张力、排除合唱/和声/重混响），定稿后优先用 `suno-export.mjs --auto` 走 Pro 官方 MP3 导出锁定商用权（额度不足时回退 `suno-record.mjs`），随后按三档原则处理人声：纯独唱舒适区曲目走 `being-music` 本机 1:1 换声与 `Clear-Balanced` 混音；高音/合唱曲目若尾奏有纯净舒缓器乐留白，可用 `SourceCode/pipeline/add-spoken-echo.mjs` 试听并叠入本集播客收官原声落款；史诗宏大管弦乐或不适叠加口播的曲目直接保留原版，不强求。
5. **混音与双轨时间轴合成**：`node SourceCode/pipeline/mix-episode.mjs --slug <slug>`（生成 `dist/audio.mp3`、`dist/transcript.json` 与 `dist/theme-song.mp3`）；若含配套音乐，紧接着运行 `node SourceCode/pipeline/align-theme-song.mjs --slug <slug>` 生成并校验 `assets/theme-song-timeline.json`（换歌或重录后须重跑，否则站点会回退为静态歌词）。
6. **同步站点并验证**：`node SourceCode/pipeline/sync-site.mjs`，本地预览确认后按需部署。

## 验证命令

```bash
node --test SourceCode/pipeline/test/pipeline.test.mjs
node SourceCode/pipeline/sync-site.mjs
pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
node SourceCode/pipeline/lib/deploy-preflight.mjs
pnpm --dir SourceCode/web run test:e2e
```

## 前端性能与缓存防复发铁律

每次新增动效、图层、静态资源或调整构建／路由配置，必须同时遵守以下硬约束（对应自动化门禁见 `deploy-preflight.mjs`、`pipeline.test.mjs`、`perf-loading.spec.ts` 与 `Document/architecture.md` 第 5 节）：

- **缓存分层与 `_headers` 规则**：顶层 `/*` 统一 `public, max-age=0, must-revalidate`；所有后续覆盖 `Cache-Control` 的规则块（含 `/{assets,fonts,media}/404.html` 的 `no-store`）必须先写 `! Cache-Control`（`!` 后严格单空格），严防 Cloudflare Pages 逗号拼接污染；根目录不得有 `404.html`、`dist/fonts/manifest.json` 不得暴露上线；`catalog.json` 与所有媒体 URL 必须带 `?v=<8位SHA256>`。
- **同源图片零重复下载**：前端 `new Image()` 仅在跨域 CDN 时附加 `crossOrigin = 'anonymous'`，同源路径严禁无条件加 CORS（会分裂浏览器缓存槽导致首屏双倍拉图）。
- **动画与移动端渲染／音频红线**：柔焦背景与互动光池 Canvas 必须封顶 `dpr <= 1`、桌面背景 `<= 30fps`、移动端背景首帧静态保帧停转连续 `rAF` 且跳过亚麻织纹与 hover 纹理烘焙；实时舞台封顶 `<= 60fps` 桌面 / `<= 30fps` 移动；移动端不挂载指针彩蛋画布、不预热或加载 WebGL 转场分包、固定浮层禁用移动实时 `backdrop-blur-xl`，且 `PlayerContext` 在移动端跳过 `AudioContext.createMediaElementSource` 接管直走系统原生流媒体解码；全屏弹层遮挡或 `document.hidden` 时底层必须暂停 `rAF`；交互型 Canvas（掠射侧光、指针光池、黑胶惯性）静止收敛后必须停转 `rAF` 休眠；严禁在 60fps 循环内反复 `createRadialGradient`、全画布 `fillRect` 或触发 DOM `height` 重排。
- **静态双层字体、AAC 音频与三档封面**：新增 UI 或正文汉字后必须在含 `fontTools` 与 `ffmpeg` 的本机环境重跑 `sync-site.mjs`（生成去注释静态双层中文字体核心包 `<= 120 KB` + 按需扩展包不预加载、512 px 移动封面 `cover-sm.webp <= 110 KB`、与 `+faststart` AAC 音频型 `.mp4` -- 禁用不被 Cloudflare 默认边缘缓存的 `.m4a` 后缀 -- 朗读 `<= 96 kbps` / 原声 `<= 144 kbps`）并经 `deploy-preflight.mjs` 校验；模块级 `Map` 缓存必须有界（带容量上限与 `ObjectURL` 回收）。
- **上线强制门禁**：`deploy.mjs` 内置 `runDeployPreflight()` 拦截，禁止绕过 `deploy-preflight.mjs` 直接上传 `dist/`。

## 项目红线

- **付费生成先确认**：任何调用 `gemini-image.mjs`、`gemini-music.mjs` 前必须先确认参数与预计费用；禁止自动执行付费 AIGC。
- **部署与域名先确认**：严禁部署到保留项目 `being-site`；站点配置固定指向 `being-podcast`。
- **中英文排版**：所有对外文案与文稿使用全角中文标点，中英/数字交界加半角空格。
- **密钥不入库**：飞书、Gemini、Cloudflare 凭证统一读取 `C:/Users/PC/.env`，绝不写入仓库文件或前端构建产物。

## BWorkflow 激活约定

本项目启用 BWorkflow 交付流程。每条提问前，提问提交 hook（如 Claude Code 的 `UserPromptSubmit`）
会注入 `bwf.js status` 的结果。请据此行动：

1. **若 status 报未初始化** → 先引导用户走 S0 定级（调 `/S0-delivery-grade`），不要直接开工。
2. **否则按注入的 `current_stage` 调对应 skill**
   （S0→`/S0-delivery-grade` … S6→`/S6-delivery-change`，轻量模式设计锁定→`/SL-delivery-design`；
   S6 proposal 实现并验证通过后归档用 `/S6-archive`）。
3. **拎出人要判的点**：把 status 里的 [V] 查证项 / [H] 判断项以选择题形式交给用户，
   **不替用户下结论**；用户选择后由你调 `node .b_workflow/bin/bwf.js result <stage> <id> <choice-id>` 落库
   （`<choice-id>` 为报告 `human_verify.options[].id`，如 `va-accept`）。
4. **不直接编辑** `.b_workflow/state.yaml` 及报告末尾的 `verify / human_verify / result` 机器块；
   只通过 `node .b_workflow/bin/bwf.js` 维护。报告正文可以直接写。
5. **报告只写流程完成情况，不写项目决策**：报告（`.b_workflow/reports/`）只精炼记录本阶段门禁结论、
   `result`、待决 [V]/[H]、下一步与决策索引。**项目决策（方案 / 取舍 / 接口 / 范围 / 根因）一律沉淀到
   项目正式文档目录**（由项目约定，未约定时询问用户一次），报告里只放指向该文档的指针，
   绝不把决策正文写进报告。
6. 跨阶段门禁以上游报告的 `result` 为唯一可信来源，不要用 `test -f` 冒充。

