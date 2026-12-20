# proposal-0027 上线前架构整理：彻底防复发卡顿、缓存过期与发版回归（Type-D）

## 根因分类（Type-D 强制）

本提案面向 `proposal-0021` 至 `proposal-0026` 密集视觉与功能迭代后的上线前最后收口，针对历史上反复出现的「缓存太久／发版黑屏」与「移动端／高刷屏卡顿」两大老毛病做系统性架构整理与自动化门禁固化。经全仓代码与产物审计，定位以下 3 类架构级根因：

### 根因 A：缓存策略拼接缺陷与无版本元数据漂移（「缓存太久 / 发版异常」隐患）

1. **Cloudflare Pages `_headers` 同名头叠加污染（高危）**：`SourceCode/web/public/_headers` 中 `/assets/404.html`、`/fonts/404.html`、`/media/404.html` 未先使用 `! Cache-Control` 剥离上层 `/assets/*`、`/fonts/*`、`/media/*` 的长缓存规则；按 Cloudflare Pages 规范，多规则命中时同名 `Cache-Control` 会以逗号拼接（产出冲突头 `public, max-age=31536000, immutable, no-store`），同时缺少顶层 `/*` 兜底与 `/rss.xml` 规则，未来新增或带尾斜杠 SPA 路径可能落空。
2. **`catalog.json` 缺乏构建期内容指纹（高危）**：`index.html` 与 `useCatalog.ts` 直接请求裸路径 `/data/catalog.json`，在微信内置 WebView、移动 Safari bfcache 或弱遵从 `must-revalidate` 的代理节点下，发版后仍可能命中旧目录导致看不到新单集或拿到旧媒体链接。
3. **构建期产物泄漏与 `--skip-copy` 版本号丢失（中危）**：`public/fonts/manifest.json` 随静态目录落入 `dist/fonts/` 并命中 `/fonts/*` 的 `immutable` 规则；`sync-site.mjs` 在 `--skip-copy` 模式下 `prepared` 为 `null` 会导致所有媒体 URL 丢失 `?v=<8位哈希>`。
4. **长驻旧标签页动态分包 404 自愈不完整（中危）**：`main.tsx` 仅监听 `vite:preloadError`，未覆盖部分浏览器（如 Safari / Firefox）直接抛出动态 `import()` 失败的 `unhandledrejection`，且根部缺少 React `ErrorBoundary` 兜底，发版切换瞬间可能出现白／黑屏卡死。

### 根因 B：高频叠加渲染、同源重复拉图与无休眠循环（「卡顿 / 发烫掉帧」隐患）

1. **同源封面双倍网络请求与主线程同步烘焙卡顿（高危）**：`SourceCode/web/src/lib/blurBackdrop.ts` 仍对所有图片硬设 `img.crossOrigin = 'anonymous'`，与 `index.html` preload 及 `<img>` 的无 CORS 缓存槽分裂，导致首屏及每次切篇同源 `cover.webp` 被重复下载两遍；且 `256×256` 同步像素级双轮模糊 + 146 次笔触绘制 + `toDataURL` 同步编码会阻塞快速切篇首帧。
2. **背景全屏高刷无限空转与大面积 `mix-blend-screen` 过载（高危）**：
   - `ApertureBackdrop.tsx` 全站三页常驻全屏 `<canvas>` 在桌面端 `minInterval = 0`（120Hz/144Hz/240Hz 显示器以满刷狂跑）且 `dpr` 上限 `2`（柔焦背景完全无需 2x 像素）；
   - 首页 `/` 的 `atelier-light-shaft` 挂有 `mix-blend-screen` 且内部双层超视口（`-inset-[14%]`）`conic-gradient` 永久 `repeat: Infinity` 动画，叠加 `mix-blend-soft-light` 亚麻层与全屏 Canvas，静默停驻也持续消耗大量 GPU 填充率；
   - 全屏弹层（灯箱／熄灯听画／黑胶 B 面／关于）遮住画面时，底层全屏动画仍未暂停。
3. **`RhythmLightStage.tsx` 每帧重复分配 11+ 个渐变对象与全画布填充（中高）**：音乐态每帧在扩展大画布上新建 `washGrad`、`rimGrad` 及 9 个 `linearGradient` 并执行全画布 `fillRect`，桌面高刷同样无帧率上限且 DPR 偏高。
4. **`RakingLightCanvas.tsx` 鼠标停驻画幅永不休眠（中高）**：当指针停留在灯箱或熄灯听画油画区域内静止不动时，因仅在 `!inside` 退出循环，主线程仍以 60--144fps 永续执行逐像素 Sobel 光照计算与 `putImageData`；同时内循环使用了高开销 `Math.pow(ndoth, 16)`。
5. **非合成动画与交互期高频布局重排（中）**：
   - `ApertureDialRail.tsx` 指针划过刻度尺时逐像素触发 React `setState` 并修改 60+ 根刻度 `height`（每帧全量 React diff + layout reflow）；
   - `CinemaEntrancePage.tsx` 封面切帧动画使用非合成属性 `filter: brightness(...)`；
   - `CraftVinylDisc.tsx` 在 `rAF` 中每帧重复调用 `setAttribute` 且 `document.hidden` 未暂停；
   - `CinemaPointerPlayground.tsx` 移动光池每帧新建 2 个 `RadialGradient`；
   - `WorldsGalleryPage.tsx` 高亮卡片使用大半径 `filter: drop-shadow(0 0 34px ...)`；
   - 多处模块级 `Map` 缓存（`imageCache`、`spreadTranscriptCache`、`cinemaTranscriptCache`、`paletteCache`、`edgeCache`、`cornerToneCache`）缺少容量上限。

### 根因 C：构建产物漂移与上线前自动防复发门禁缺失（系统性防复发）

1. **中文字体子集静默过期（实锤缺陷）**：当前 `public/fonts/manifest.json` 停留在 `2026-12-19` 的 `1588` 字（`noto-serif-sc.d8be2f8c.woff2`），而全站实际需要 `1674` 字，因最近运行环境无法访问 `fontTools` 被静默回退，**缺失 86 个新 UI／正文汉字**，上线后将出现混排回退系统字体。
2. **零引用死资源与废弃字体残留**：`SourceCode/web/src/assets/brand/being-world-wordmark-light.webp`（30.4 KB）与 `src/assets/brand/favicon.svg` 已全仓零引用；`IBM Plex Mono` 已被视觉体系弃用，但仍在打包输出 WOFF2 并在 `index.html` 内联无效 `@font-face`。
3. **缺乏发布前强制自检门禁**：`deploy.mjs` 构建后直接上传，未校验 `_headers` 规则、子目录 `404.html`、带 `?v=` 的 `catalog.json` 与媒体链接、字体子集完整性及 Cloudflare Pages `25 MiB` 单文件红线。

---

## 变更范围（全部 100% 保持既有暗房油画视觉与彩蛋体验无损）

### 1. 缓存架构彻底防复发加固

- **`SourceCode/web/public/_headers`**：采用顶层 `/*` 默认 `public, max-age=0, must-revalidate` 兜底（覆盖所有既有与未来 SPA 路由及尾斜杠变体），所有细分路径规则（`/assets/*`、`/fonts/*`、`/media/*`、`/data/*`、`/rss.xml`、图标与 OG）及子目录 `404.html` 全部严格使用 Cloudflare Pages 官方 `! Cache-Control` 先剥离再覆写，彻底杜绝同名头逗号拼接污染。
- **`SourceCode/web/vite.config.ts` & `SourceCode/web/index.html` & `SourceCode/web/src/hooks/useCatalog.ts`**：构建期计算 `public/data/catalog.json` 的 8 位 SHA-256 注入 `<link rel="preload" href="/data/catalog.json?v=...">` 与编译期常量 `__CATALOG_VERSION__`，`useCatalog.ts` 以带版本 URL + `cache: 'no-cache'` 拉取，彻底穿透微信 WebView、Safari bfcache 与顽固代理；`closeBundle` 清理 `dist/fonts/manifest.json` 不对外暴露。
- **`SourceCode/pipeline/sync-site.mjs`**：即使 `--skip-copy` 模式也从 `distDir` 计算 8 位 SHA-256 附加 `?v=`；与既有 `prepareEpisodeWebFiles` 保持一致。
- **`SourceCode/web/src/main.tsx` & `SourceCode/web/src/App.tsx`**：补充动态分包加载失败 `unhandledrejection` 监听（与 `vite:preloadError` 共用 10 秒防循环单次自愈刷新）及轻量化根级暗房 `ErrorBoundary`，发版切换瞬间绝不白屏／黑屏死机。

### 2. 渲染与交互性能无损防卡顿加固

- **`SourceCode/web/src/lib/blurBackdrop.ts` & `ApertureBackdrop.tsx`**：
  - 修复 `loadCoverForBlur` 仅跨域时加 `crossOrigin = 'anonymous'`，消除同源封面重复请求；
  - 将烘焙尺寸优化为 `192×192`（8×8 宽刷格 + 32 笔点彩，像素量降 44% 且油画笔触墙同样鲜明），改用异步 `toBlob` + `URL.createObjectURL`（配 LRU 淘汰自动 `revokeObjectURL`）并让出首帧绘制；
  - `ApertureBackdrop` 全屏 Canvas 的 `dpr` 封顶为 `1`、帧率封顶至桌面 `30fps` / 移动端 `20fps`（保持完全相同的缓慢漂浮速度），支持 `paused` 属性在全屏遮罩打开时自动停帧；首页斜窗光柱改为轻量平滑呼吸，消除超视口 `mix-blend-screen` 逐帧全屏重合成过载。
- **`SourceCode/web/src/components/RhythmLightStage.tsx`**：
  - 音乐态宽幅主光海与外缘光环改用预烘焙径向光斑图章 `drawImage`（消除每帧 11 次渐变分配与全画布 `fillRect`）；
  - 桌面端锁定 `60fps` 上限、移动端 `30fps`，`dpr` 封顶为移动端 `1` / 桌面端 `1.5`。
- **`SourceCode/web/src/components/RakingLightCanvas.tsx`**：
  - 指针静止且 `smoothU/V` 与 `presence` 收敛后自动停转 `rAF` 休眠（零后台空转），同时保持 `data-raking-state` 语义与 E2E 兼容；
  - 以快速连乘替代 `Math.pow(ndoth, 16)`，帧率上限 `45fps`。
- **`SourceCode/web/src/components/ApertureDialRail.tsx`**：
  - 刻度波峰高度改用纯 GPU `transform: scaleY(...)`（零 layout reflow），指针悬停波峰经 `rAF` + ref 直接更新 DOM 样式（悬停划过刻度尺 0 次 React 重渲染）。
- **`SourceCode/web/src/components/CinemaPointerPlayground.tsx` & `CraftVinylDisc.tsx` & `CinemaEntrancePage.tsx` & `WorldsGalleryPage.tsx`**：
  - `CinemaPointerPlayground` 悬停光池改用预烘焙光斑图章、`dpr` 封顶 `1` 并锁定 `60fps` 上限；
  - `CraftVinylDisc` 仅在物理状态变更时写 `data-vinyl-physics` 属性，且 `document.hidden` 自动挂起不空转；
  - `CinemaEntrancePage` 封面切帧移除非合成 `filter: brightness` 动画（保留纯 GPU `opacity` + `scale`），全屏遮罩打开时向 `ApertureBackdrop` 传入 `paused`；
  - `WorldsGalleryPage` 光谱高亮改用 GPU 友好的外框光晕，移除大半径 `filter: drop-shadow`；
  - 为 `VortexPortalCanvas`、`coverPalette.ts`、`CinemaEntrancePage`、`SpreadReaderPage` 的模块级缓存 `Map` 增加有界容量保护，清理 `SpreadReaderPage` 复制提示定时器。

### 3. 字体一致性、死资源清理与部署前强制架构门禁

- **`SourceCode/pipeline/lib/font-optimize.mjs` & `vite.config.ts` & `asyncFonts.ts`**：
  - 在 `manifest.json` 中记录 `charsHash`（全站字符集 SHA-256），当检测到字符集变化且本地缺少 `fontTools` 时显式标记 `stale: true` 并发出高优先级告警，阻断缺字版本上线；并在本机有 `fontTools` 的环境下完整重生成包含全部 `1674` 字的 `noto-serif-sc.*.woff2`；
  - 清理已废弃的 `IBM Plex Mono` 打包与内联 `@font-face`（保留 `SourceCode/config/fonts/ibm-plex-mono-*.woff2` 不删或按 Being 指示移除；本提案默认仅停止生成无用产物与内联 CSS，需删除本地死资源时显式经 Being 确认）；
  - 统一 `index.html` `theme-color` 与 `App.tsx` fallback 背景为 `#0B0A0C`。
- **新增 `SourceCode/pipeline/lib/deploy-preflight.mjs` 并接入 `SourceCode/pipeline/deploy.mjs`**：
  - 每次构建后与部署前强制校验：`_headers` 完整性与 `! Cache-Control` 防叠加规则、子目录 `404.html` 存在且根目录无 `404.html`、`dist/fonts/manifest.json` 已剔除、`index.html` 零外部字体 CDN 且带 `?v=` 预加载 `catalog.json`、`catalog.json` 全部媒体带 `?v=` 且文件存在、字体子集未过期、`dist/` 单文件 `< 25 MiB`、项目名非 `being-site`。
- **文档与测试同步**：
  - 同步 `Document/architecture.md` 补充缓存分层与发布前架构门禁说明；
  - 在 `SourceCode/pipeline/test/pipeline.test.mjs` 新增 `_headers` 解析防回归单测、`deploy-preflight` 门禁单测及 `--skip-copy` 版本号回归单测；
  - 在 `SourceCode/web/e2e/perf-loading.spec.ts` 新增「同源封面零重复网络请求」「`catalog.json` 带 `?v=` 请求」「无外部字体与无 `IBM Plex Mono` 冗余声明」等防复发 E2E 断言。

---

## 需 Being 明确确认项

1. **是否批准 `proposal-0027`（Type-D 上线前架构整理）**？
2. **关于零引用死资源删除（命中删除红线，请单独确认）**：是否一并删除以下确认零引用的旧文件？
   - `SourceCode/web/src/assets/brand/being-world-wordmark-light.webp`（30.4 KB，已由矢量 `BeingWorldWordmark.tsx` 替代）
   - `SourceCode/web/src/assets/brand/favicon.svg`（1.3 KB，实际使用 `public/favicon.svg`）
   - `SourceCode/config/fonts/ibm-plex-mono-latin-400.woff2` 与 `ibm-plex-mono-latin-500.woff2`（已停用等宽字体）
3. **关于未追踪实验音频**：`Document/research/being-suno.m4a`、`being-suno-2.m4a`、`being-voice.m4a` 共约 `3.0 MB`，是否保留在本地但不入 Git（加入 `.gitignore` 或保持忽略），避免污染仓库体积？
4. **关于提交与线上部署**：本提案实施并跑完所有门禁（单测 + 构建 + preflight + Playwright 全量 E2E + 真机视觉抽检）后，**再向你汇报结果，由你单独确认后再执行 Git 提交与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署**。

---

## 验收方式

1. **自动化防复发门禁全绿**：
   - `node --test SourceCode/pipeline/test/pipeline.test.mjs` 全绿（含 `_headers` 防污染、preflight 门禁与 `--skip-copy` 哈希单测）；
   - `node SourceCode/pipeline/sync-site.mjs` 完成最新全字集 `noto-serif-sc` 重建（0 缺字）与媒体版本同步；
   - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 通过；
   - `node SourceCode/pipeline/lib/deploy-preflight.mjs` 100% 通过；
   - `pnpm --dir SourceCode/web run test:e2e` 全绿（含新增零重复封面请求、`catalog.json?v=` 与缓存一致性断言）。
2. **真机视觉与流畅度自检**：在生产预览下核对桌面 `1440×900` 与移动 `390×844` 渲染截图、确认暗房光影、油画笔触、黑胶惯性与掠射侧光 100% 无损且无横向溢出与控制台报错。

## Agent 自检

- **分类**：Type-D（偿还技术债与防复发架构加固）；不改变已锁定的交互与视觉设计基线，仅同步 `Document/architecture.md` 补充缓存分层与发布前门禁契约。
- **契约与打包**：零新增运行时 npm 依赖，前端静态产物与 Cloudflare Pages 部署形态不变，向后兼容既有所有单集数据。

## 代码审查

- **缓存分层与发版自愈加固（`_headers`、`vite.config.ts`、`index.html`、`useCatalog.ts`、`main.tsx`、`chunkRecovery.ts`、`App.tsx`、`sync-site.mjs`）**：核对 `_headers` 已采用顶层 `/*` 统一 `public, max-age=0, must-revalidate` 兜底，全部后续覆写块及 `/{assets,fonts,media}/404.html` 的 `no-store` 均先写严格单空格 `! Cache-Control` 剥离上层规则，彻底消除 Cloudflare Pages 逗号拼接污染与漏配路由风险；`vite.config.ts` 构建期计算 `catalog.json` 8 位 SHA-256 同步注入 `<link rel="preload" href="/data/catalog.json?v=...">` 与 `__CATALOG_VERSION__` 供 `useCatalog.ts` 精确复用（零重复请求且 100% 穿透旧缓存），`closeBundle` 生成子目录 `404.html` 并剔除不外泄的 `dist/fonts/manifest.json`；`sync-site.mjs` 在 `--skip-copy` 模式下仍计算 8 位媒体哈希；`main.tsx` + `AppErrorBoundary` 补齐 `vite:preloadError` 与动态 `import()` `unhandledrejection` 双通道防循环自愈。无阻塞问题。
- **前端无损渲染性能与内存防卡顿（`blurBackdrop.ts`、`ApertureBackdrop.tsx`、`RhythmLightStage.tsx`、`RakingLightCanvas.tsx`、`ApertureDialRail.tsx`、`CinemaPointerPlayground.tsx`、`CraftVinylDisc.tsx`、`CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`、`WorldsGalleryPage.tsx`、`VortexPortalCanvas.tsx`、`coverPalette.ts`）**：核对 `blurBackdrop.ts` 仅跨域附加 `crossOrigin = 'anonymous'` 彻底消灭同源封面双倍拉图，烘焙降为 `192×192` + 异步 `toBlob`/`ObjectURL`（配 LRU 自动 `revokeObjectURL`）；`ApertureBackdrop` 封顶 `dpr <= 1`、桌面 `30fps` / 移动 `20fps`、移动端斜窗光柱静态保帧并在全屏遮罩或 `document.hidden` 自动停帧；`RhythmLightStage` 音乐态光海/光环改用预烘焙图章并封顶 `60fps`/`30fps` 与 `dpr <= 1.5`；`RakingLightCanvas` 指针静止收敛自动休眠且用连乘替代 `Math.pow(ndoth, 16)`；`ApertureDialRail` 悬停刻度波峰改用 `rAF` + ref 直接操作纯 GPU `scaleY`（0 React 重渲染、0 layout reflow）；`CraftVinylDisc` 缓存物理状态属性且切后台停帧；封面切换移除非合成 `filter: brightness`，展厅高亮移除大半径 `filter: drop-shadow`；全部模块级 `Map` 缓存补齐有界上限，清理未回收的复制定时器。无阻塞问题。
- **字体一致性、自动化门禁与研发防复发引导（`font-optimize.mjs`、`asyncFonts.ts`、`deploy-preflight.mjs`、`deploy.mjs`、`AGENTS.md`、`Document/architecture.md`、`pipeline.test.mjs`、`perf-loading.spec.ts`）**：核对停止打包与内联废弃 `IBM Plex Mono`（零删除用户既有源码文件），为字体清单加入 `charsHash` + `stale` 校验并在本机 `fontTools` 环境下重建完整 `1683` 字 `noto-serif-sc.f3602c31.woff2`；新增 `deploy-preflight.mjs` 9 项硬门禁并强制接入 `deploy.mjs`，将全部防复发铁律沉淀至 `AGENTS.md` 与 `Document/architecture.md` 第 5 节。
- **全量验证与真机视觉自检证据**：`node SourceCode/pipeline/sync-site.mjs` 完成 7 期与 `1683` 字子集重建；`node --test SourceCode/pipeline/test/pipeline.test.mjs` 35 / 35 全绿；`pnpm --dir SourceCode/web run build`（含 `tsc --noEmit`）通过；`node SourceCode/pipeline/lib/deploy-preflight.mjs` 9 项门禁全绿（`catalog v=2f4dee7f`）；`pnpm --dir SourceCode/web run test:e2e` Playwright Chrome 19 / 19 全绿（含同源封面零重复拉图、`catalog.json?v=` 与无废弃字体断言）；`git diff --check` 无空白缺陷；已亲自审阅桌面首页、单篇音乐/朗读、灯箱掠射侧光、展厅光谱与 `390px` 移动端 6 张真机截图，确认视觉 100% 无损且无横向溢出。未擅自删除既有死资源文件，未擅自提交或部署上线。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0027.md')"
  - id: regression
    desc: 管线测试、部署门禁、类型检查、生产构建与端到端测试通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build && node SourceCode/pipeline/lib/deploy-preflight.mjs && pnpm --dir SourceCode/web run test:e2e
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0027.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0027（上线前防卡顿与防缓存过期架构整理 Type-D）？
    options:
      - id: pa-approve
        choice: 批准并实施
        status: pass
      - id: pa-revise
        choice: 修改提案
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂不处理
        status: fail
        note: 原因
result:
  proposal-status:
    status: ARCHIVED
    choice: ARCHIVED
    note: ""
    by: machine
  archive-completed:
    status: pass
    choice: archived
    note: 已归档到 Document\archive\proposal-0027-20261220-merged.md
    by: machine
  proposal-exists:
    status: pending
    choice: ""
    note: ""
    by: machine
  regression:
    status: pending
    choice: ""
    note: ""
    by: machine
  code-review-passed:
    status: pending
    choice: ""
    note: ""
    by: machine
  committed:
    status: pending
    choice: ""
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: "--note Being 批准 proposal-0027 并要求将防复发规则写入门禁与研发引导文档"
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
