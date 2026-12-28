# proposal-0031 EP 大容量扩容第一期：多片按需字体、目录轻量化与增量构建门禁（Type-B）

## 背景与实测水位

当前全站已发布 **9 期**节目，直接审计线上产物与管线代码后，确认大媒体本身（音频 `preload="none"` + AAC 206 流式播放、`transcript.json` 按需加载与 24 期 LRU、封面三档与展墙 `loading="lazy"`）已具备 O(1) 隔离能力，但底座仍有 3 处随 EP 数量线性膨胀的近期瓶颈，且第一处即将撞上门禁红线：

1. **中文字体子集逼近 320 KB 阻断红线（预计再发 1--2 期即触雷）**：
   - 当前全站累计 **1,577** 个去重字符；首屏预加载的 `noto-serif-sc-core.woff2` 已达 **491 字 / 104 KB**（红线 `120 KB`，仅剩 16 KB 余量），原因在于 `collectCoreSiteCharacters()` 把每一期的标题、歌名和整句副歌都塞进了首屏核心包；
   - 唯一扩展包 `noto-serif-sc-extra.woff2` 已达 **1,086 字 / 199 KB**，两包合计 **303 KB**，距离 `deploy-preflight.mjs` 的 `320 KB` 总红线仅余 **17 KB**；同时内联进 `dist/index.html` 的 `unicode-range` 规则已占 **11.2 KB**（`dist/index.html` 总计 15.5 KB）。
2. **`catalog.json` 携带 55%+ 首屏无关的歌词与长提示词载荷**：
   - 当前 9 期 `catalog.json` 共 **37 KB**（均摊 **4.1 KB / 期**，Brotli 后 13 KB）；其中 `themeSong.lyrics` 占 **14.3 KB（39%）**、`themeSong.lyricTimings` 占 **5.9 KB（16%）**，另有每期约 500 字节的英文 Suno `styleTags` 原文（前端仅用于提取 `90 BPM` 一枚节奏标签）；
   - 首页与 `/worlds` 静态浏览完全不需要全量歌词与逐行时间轴；若不拆分，100 期时 `catalog.json` 将膨胀至 ~410 KB，每次发版穿透缓存后均阻塞首屏点亮。
3. **`sync-site.mjs` 每次全量清空并重转全部媒体**：
   - 当前 9 期 `public/media/` 共 **61 MB / 54 个文件**（均摊 6.8 MB / 期）；每次运行 `sync-site.mjs` 均执行 `rmSync(mediaOutDir)` 并对所有历史单集重跑 FFmpeg 音频转码与 WebP 三档压缩，后期发新片同步耗时线性拉长。

本提案作为 `Document/architecture.md` 第 6 节「五层扩容框架」的**第一期（P1 · 底座扩容）**，一次性打通 10 → 50 期的底座冗余，让后续发片不再撞墙。

---

## 动工前引导（三问罗盘）

1. **层次纯不纯？**
   - **纯底座扩容**，仅涉及离线构建管线、数据加载契约与发布前门禁，不混入任何视觉改版、新动效或交互功能；游标尺视窗化、展墙分批与色谱聚类（P2）已主动剥离，留待 20--25 期再开独立提案。
2. **半径合不合理？**
   - 横跨管线（`font-optimize.mjs`、`sync-site.mjs`、`deploy-preflight.mjs`）与前端数据读取层（`vite.config.ts`、`types/podcast.ts`、`lib/media.ts`、新增 `useEpisodeLyrics.ts` 及 4 处页面/弹层调用点），属于同一条「构建 → 索引 → 按需加载 → 门禁」纵向链路，边界清晰且全程向后兼容。
   - 若你希望先压到最小改动半径，审批选项中已提供「拆分最小单（仅落字体多片分片 + 门禁水位化）」选项，一次拍板即可。
3. **不动哪里？**
   - 不改动任何视觉样式、暗房配色、动画参数、`ApertureDialRail` / `WorldsGalleryPage` / `GallerySpectrumBar` 的 UI 结构；
   - 不改动 `mix-episode.mjs`、`voice-master.mjs` 与任何 `SourceCode/episodes/*/dist/*.mp3` 母版及歌词 SHA-256 时间轴校验逻辑；
   - 不改动 `SourceCode/video/` 视频子工程、不迁移 Cloudflare R2、不触发线上部署。

---

## 变更范围与架构设计

### 1. 中文字体核心封顶 + 多片按需 `unicode-range` + 外置切片样式表

- **`SourceCode/pipeline/lib/font-optimize.mjs`**：
  - 升级子集策略为 `static-chunks-v3`（继续保留源码注释剥离与 `fontTools.varLib.instancer` 单字重 `wght=400` 静态固化）；
  - **核心包封顶（`editorial` / `noto-serif-sc-core.<hash>.woff2`）**：`collectCoreSiteCharacters()` 收敛为「全站基础标点 + 核心 UI 源码文案 + 站点与分辑元信息 + **最新 12 期**（`CORE_RECENT_EPISODES = 12`）标题与歌名 + **最新 1 期**代表词句」。核心包字符数与体积从此与历史总 EP 数彻底解耦，实测 9 期为 `101 KB`（预警 `105 KB` / 红线 `120 KB`）；
  - **扩展字符多片切片（`editorialChunks` / `noto-serif-sc-p01.<hash>.woff2` ... `pNN`）**：将除核心集之外的全部正文、历史标题与歌词汉字按字频降序切分为每片约 `220` 字（尾片 `< 20%` 时自动并入上一片避免 1 字孤片，单片实测 `41--50 KB`，预警 `52 KB` / 红线 `<= 60 KB`）的互斥 WOFF2 切片；
  - **外置切片样式表（`editorialChunksCss` / `editorial-chunks.<hash>.css`）**：由 `buildWebFonts()` 在 `public/fonts/` 生成包含所有 `editorialChunks` `@font-face` 与精确 `unicode-range` 的静态 CSS 文件（附 8 位内容指纹，命中 `/fonts/*` 一年 `immutable` 缓存），同时在 `manifest.json` 记录完整 `charsHash`、`expectedCharCount`、`editorial`、`editorialChunks` 与 `editorialChunksCssUrl`；保留对旧版单 `editorialExtra` 清单的兼容清理逻辑。
- **`SourceCode/web/vite.config.ts`**：
  - `dist/index.html` 中 `<style data-self-hosted-fonts="full">` 仅内联轻量拉丁衬线 `Being Editorial Latin` 与核心中文字体 `editorial`（保持首屏零额外 RTT 与 `< 4 KB` 内联样式体积），且仅 `preload` 拉丁主重与 `editorial` 核心包；
  - 扩展切片样式表通过非阻塞 `<link rel="stylesheet" href="/fonts/editorial-chunks.<hash>.css" media="print" onload="this.media='all'">` + `<noscript>` 兜底挂载，严禁对任何扩展 WOFF2 切片输出 `<link rel="preload">`；
  - `closeBundle` 保持清理 `dist/fonts/manifest.json` 并确保 `dist/{assets,fonts,media}/404.html` 齐全。

### 2. `catalog.json` 轻索引化 + 单集按需 `lyrics.json` 契约

- **`SourceCode/pipeline/sync-site.mjs`**：
  - 对含歌词或逐行时间轴的单集，在 `public/media/<slug>/` 输出压缩后的 `lyrics.json`：
    ```json
    {
      "slug": "ep-09-still-on-the-pitch",
      "lyrics": "[Verse 1]\n...",
      "lyricTimings": [[16.12, 20.7]],
      "styleTags": "...",
      "sunoUrl": "https://suno.com/song/..."
    }
    ```
  - 为 `lyrics.json` 计算 8 位 SHA-256 指纹并在 `catalog.json` 的 `themeSong` 中输出轻量索引字段：
    `{ title, audioUrl, audioBytes, durationSec, signatureLine, tempoLabel, hasLyrics, hasTimedLyrics, lyricsUrl }`；
  - 停止向 `catalog.json` 内联全量 `lyrics`、`lyricTimings`、`styleTags` 原文与前端未渲染的 `sunoUrl`（实测 `catalog.json` 立刻从 37 KB 降至约 14--15 KB，单期均摊降至约 1.5 KB，减重 60%+）；
  - 收集全站字体字符 `collectSiteCharacters()` 仍直接从单集源 `episode.json` / `assets/theme-song-timeline.json`（或已落盘 `lyrics.json`）与 `transcript.json` 提取，确保歌词汉字 100% 覆盖不缺字。
- **`SourceCode/web/src/types/podcast.ts` & `SourceCode/web/src/lib/media.ts`**：
  - 新增 `EpisodeLyricsData` 类型；`ThemeSongInfo` 新增可选字段 `signatureLine?`、`tempoLabel?`、`hasLyrics?`、`hasTimedLyrics?`、`lyricsUrl?`，同时保留 `lyrics?`、`lyricTimings?`、`styleTags?` 向后兼容；
  - `getSignatureLyricLine(episode)` 优先返回 `episode.themeSong?.signatureLine`，缺省时回退解析 `episode.themeSong?.lyrics`；
  - `resolveActiveLyricState(episode, currentTime, lyricsOverride?)` 支持传入懒加载后的 `EpisodeLyricsData`，与内联字段完全等效。
- **新增 `SourceCode/web/src/hooks/useEpisodeLyrics.ts` 并接入消费端**：
  - 封装按需拉取 `lyricsUrl`、并发请求去重与 **24 期有界 LRU 缓存**（与 `SpreadReaderPage` / `CinemaEntrancePage` 既有 `transcript.json` 缓存严格对称）；
  - `SpreadReaderPage.tsx`：进入单篇页且 `hasLyrics` 为真时调用 `useEpisodeLyrics`，将 `lyrics` 与 `lyricTimings` 传入 `LyricsView` 与 `DarkroomImmersionOverlay`；
  - `CinemaEntrancePage.tsx`：仅在聚焦单集处于音乐激活态（`isFocusedMusicActive`）且 `hasTimedLyrics` 为真时启用 `useEpisodeLyrics` 渲染实时歌词字幕，**严格守住静默首屏零拉取 `lyrics.json` 与 `transcript.json` 的红线**；
  - `VinylSideBModal.tsx`：优先使用 `episode.themeSong?.tempoLabel`，缺省时回退正则解析 `styleTags`。

### 3. `sync-site.mjs` 按期增量同步缓存

- 在 `SourceCode/web/.cache/sync-media-cache.json`（位于 `public/` 之外，绝不进入构建产物 `dist/`，并同步将 `SourceCode/web/.cache/` 加入 `.gitignore`）记录每期已优化输出的源指纹（含源文件 `audio` / `themeSong` / `cover` / `transcript` / `theme-song-timeline.json` 的 `size + mtimeMs`、`episode.json` 中封面与歌单相关字段哈希、以及优化器版本常数 `SYNC_CACHE_VERSION`）；
- 运行 `node SourceCode/pipeline/sync-site.mjs` 时：
  - 指纹命中且 `public/media/<slug>/` 目标产物完整存在 → 直接复用现成转码结果与 `coverPalette`，跳过 FFmpeg 与 Sharp/Python 封面重压；
  - 指纹变化或目标缺失 → 仅重建该变更单集目录；
  - 自动清理已下线/改回 draft 的孤儿 `public/media/<old-slug>/` 目录；
  - 提供 `--force` 参数支持随时清空缓存强制全量重建。

### 4. `deploy-preflight.mjs` 容量水位与双档预警门禁

- **中文字体双档门禁（取代固定 320 KB 总和死红线）**：
  - 核心包 `editorial`：黄灯预警 `> 105 KB`，红灯阻断 `> 120 KB`；
  - 扩展切片池 `editorialChunks`：校验每个切片物理文件齐全、无任何切片出现在 `<link rel="preload">` 中、**单片预警 `> 52 KB` / 红线 `<= 60 KB`**，校验外置 `editorial-chunks.<hash>.css` 存在且被 `dist/index.html` 引用，并继续全站比对 `charsHash`（含外置 `lyrics.json`）确保零缺字；
  - 补充音频截断拦截：对 `durationSec >= 30s` 的朗读/原声曲若产物 `< 8 KB` 直接阻断，配合 `audio-optimize.mjs` 同目录临时文件原子重命名与 `sync-site.mjs` 字节大小校验，彻底杜绝并发或中断残留截断音频。
- **目录与按需歌词契约门禁**：
  - `catalog.json` 原始体积：黄灯预警 `> 100 KB`，红灯阻断 `> 150 KB`；
  - 校验每期 `themeSong.hasLyrics` 为真时必须输出带 8 位内容指纹的 `lyricsUrl` 且对应物理 `dist/media/<slug>/lyrics.json` 哈希一致，禁止未拆分的整段全量歌词重新回流进 `catalog.json`。
- **中远期扩容水位预警（仅 `warnings` 提示，不阻断发版）**：
  - `episodes.length >= 24`：提示触发 P2（展墙分批、本地检索、游标尺窗口化与色谱聚类）；
  - `dist/media/` 总量 `>= 200 MB`：提示触发 P3（大媒体迁移至 Cloudflare R2）。

---

## 验收方式（L2 跨模块契约与端到端回归）

1. `node SourceCode/pipeline/sync-site.mjs` 首次重建全站多片字体、轻量化 `catalog.json`、单集 `lyrics.json` 与增量缓存；再次执行验证增量命中（秒级完成且产物逐字节一致）；
2. `node --test SourceCode/pipeline/test/pipeline.test.mjs` 全绿（新增多片字体切片、核心包 12 期封顶、`catalog.json` 瘦身与 `lyrics.json` 拆分、增量缓存命中/失效、`deploy-preflight.mjs` 黄红双档水位单测）；
3. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 零错误通过；
4. `node SourceCode/pipeline/lib/deploy-preflight.mjs` 全部门禁通过并输出清晰容量水位摘要；
5. `pnpm --dir SourceCode/web run test:e2e` Playwright Chrome 全量回归全绿（更新并强化 `perf-loading.spec.ts`：校验手机首屏零预加载 `noto-serif-sc-p*` 切片、静默首屏零拉取 `lyrics.json`、播歌与进入单篇页正常按需加载实时歌词与时间轴）；
6. 变更完成后执行只读代码审查并记录 `review-verdict: pass`，同步更新 `Document/architecture.md` 第 2.3 / 5 / 6 节与 `AGENTS.md` 中的门禁数值说明。

## Agent 自检

- **地板分类**：`Type-B`（扩展 `Document/architecture.md` 锁定数据契约与字体分片策略，同步纳入构建增量缓存与门禁水位升级；零新增第三方 npm 依赖，前端视觉与交互零破坏）。
- **向后兼容**：`ThemeSongInfo` 保留旧字段回退，现有单集生产 7 步流命令与 Cloudflare Pages 部署流程完全不变。

## 代码审查

只读复核本提案全部 19 处变更文件（新增 `SourceCode/web/src/hooks/useEpisodeLyrics.ts`，修改 `SourceCode/pipeline/lib/font-optimize.mjs`、`SourceCode/pipeline/lib/audio-optimize.mjs`、`SourceCode/pipeline/lib/deploy-preflight.mjs`、`SourceCode/pipeline/sync-site.mjs`、`SourceCode/pipeline/test/pipeline.test.mjs`、`SourceCode/web/vite.config.ts`、`SourceCode/web/src/types/podcast.ts`、`SourceCode/web/src/lib/media.ts`、`SourceCode/web/src/components/VinylSideBModal.tsx`、`SourceCode/web/src/components/LyricsView.tsx`、`SourceCode/web/src/components/DarkroomImmersionOverlay.tsx`、`SourceCode/web/src/pages/CinemaEntrancePage.tsx`、`SourceCode/web/src/pages/SpreadReaderPage.tsx`、`SourceCode/web/e2e/perf-loading.spec.ts`、`SourceCode/web/e2e/player-mobile.spec.ts`、`SourceCode/web/e2e/stage-effects.spec.ts`、`.gitignore`、`Document/architecture.md`、`AGENTS.md`；`git diff --check` 零空白异常，零遗留调试代码，未触碰既有未提交业务改动与 `episodes/*/dist/*.mp3` 母版）：

1. **多片按需字体与 HTML 瘦身**：`font-optimize.mjs`（`static-chunks-v3`）将核心包严格封顶于「固定 UI + 最新 12 期标题/歌名 + 最新 1 期代表句」（实测 **476 字 / 101 KB**），其余 1,101 字按字频降序切分为 **5 片互斥静态 WOFF2**（220--221 字/片，实测 **41--50 KB/片**，自动吸收 1 字残片），`@font-face` 外置为 `/fonts/editorial-chunks.<hash>.css`（9.8 KB 原始，命中 `/fonts/*` 一年 `immutable` 缓存并以 `media="print" onload="this.media='all'"` 非阻塞接入）；`dist/index.html` 由 **15.53 KB（5.46 KB gzip）** 降至 **7.25 KB（2.46 KB gzip，-53%）**；实测生产预览下移动端首页拉取扩展字体切片数为 **0**。
2. **`catalog.json` 轻索引与按需 `lyrics.json`**：`sync-site.mjs` 将每期全量歌词、逐行时间轴与 `styleTags` 外置为带 8 位内容指纹的 `/media/<slug>/lyrics.json?v=`，目录仅保留 `signatureLine`、`tempoLabel`、`hasLyrics`、`hasTimedLyrics` 与 `lyricsUrl`；`catalog.json` 由 **37.0 KB（13.0 KB Brotli）** 降至 **13.3 KB（4.1 KB Brotli，-64%）**；前端 `useEpisodeLyrics` 提供请求去重与 24 期有界 LRU，静默首页零拉取 `lyrics.json`，播歌与进入单篇页无缝按需拉取且保留旧内联字段回退。
3. **增量同步与原子抗截断加固**：`sync-site.mjs` 基于 `SourceCode/web/.cache/sync-media-cache.json`（不入 `public/` / `dist/`，已入 `.gitignore`）实现按资产增量复用，未改动复跑同步耗时由 **103 秒** 降至 **0.35 秒**（9/9 复用），并支持 `--force` 全量重建；同时针对压测中发现的并发中断截断隐患，已补齐 `audio-optimize.mjs` 同目录临时文件原子 `renameSync`、`sync-site.mjs` 字节大小校验自动自愈（实测精准单修 1 期截断音频并复用其余 8 期）及 `deploy-preflight.mjs` 截断拦截门禁。
4. **全链路回归与生产画面实测**：
   - `node --test SourceCode/pipeline/test/pipeline.test.mjs`：**48/48 全部通过**（含 4 组新增 P1 契约、增量缓存与水位门禁测试）；
   - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`：零错误通过；
   - `node SourceCode/pipeline/lib/deploy-preflight.mjs`：全绿通过（`9 期节目，catalog 13.3 KB v=5e5ee997，核心字体 101 KB + 5 切片（最大 50 KB），media 58.3 MiB`）；
   - `pnpm --dir SourceCode/web run test:e2e`：Playwright Chrome **21/21 全部通过**（零控制台/页面报错）；
   - 生产产物 `dist/` 实机渲染审阅 `mobile-home.png`（390×844）与 `desktop-spread-lyrics.png`（1440×900）：思源宋体渲染清晰零缺字，移动端首屏扩展切片与 `lyrics.json` 均为 0 请求，桌面单篇播歌即刻按需拉取 `lyrics.json` 并完整呈现同步歌词。
5. **非阻塞观察**：当前 9 期在 12 期核心窗口内，核心字体为 101 KB（预警 105 KB / 红线 120 KB）；待推进至 12 期饱和时若偶遇生僻标题触及 105 KB 黄灯预警，只需将 `CORE_RECENT_EPISODES` 由 12 调整为 8 即可保持核心包恒定 `<= 100 KB`。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: bworkflow-exists Document/changes/proposal-0031.md
  - id: regression
    desc: L2 跨模块契约、类型检查、生产构建、部署门禁与端到端回归通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build && node SourceCode/pipeline/lib/deploy-preflight.mjs && pnpm --dir SourceCode/web run test:e2e
  - id: arch-gates
    desc: 结构防回流门禁通过（解析 bworkflow.yaml 的 verify.S4['arch-gates']；未配置自动跳过）
    run: bworkflow-arch-gates
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0031.md','utf8')) ? 0 : 1)\""
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0031（EP 大容量扩容第一期：多片按需字体、目录拆 lyrics.json、增量同步与门禁水位预警，Type-B）？
    options:
      - id: pa-approve
        choice: 批准完整第一期并开始实施
        status: pass
      - id: pa-revise
        choice: 调整范围（如拆分为仅字体分片+门禁最小单）
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂不实施，仅保留 architecture.md 扩容蓝图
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
    note: 已归档到 Document\archive\proposal-0031-20261228-merged.md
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
    note: 未配置 arch-gates，自动跳过
    by: machine
  code-review-passed:
    status: pass
    choice: passed
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0031 完整第一期并开始实施
    by: user
    choice_text: 批准完整第一期并开始实施
```

<!-- END_BWF_STATE -->
