# proposal-0028 移动端加载、渲染与弱网缓冲第一梯队深度优化（Type-D）

## 根因分类（Type-D 强制）

在真机移动端实测并直连排查 `https://podcast.being.net.ai`（国内无代理直连 Cloudflare Pages 绕路美西 LAX，实测吞吐波动在 `10--47 KB/s`）后，定位出阻碍移动端「首屏秒开 / 滑动跟手 / 弱网不断流」的 4 类程序与构建根因：

### 根因 A：可变中文字体单文件 609 KB + 注释字污染 + 整包 `preload` 抢占首屏带宽

1. `SourceCode/pipeline/lib/font-optimize.mjs` 直接对可变字体 `NotoSerifSC-VF.ttf` 做全轴子集化（保留 200--900 `gvar` 变体表），且 `walkUiSourceChars()` 未剥离 `.ts/.tsx` 源码中的中文注释，将 681 个纯注释汉字一并打入前端字体包，导致 `noto-serif-sc.*.woff2` 膨胀至 `609.4 KB`（直连跨洋链路耗时近 20 秒）。
2. `SourceCode/web/vite.config.ts` 对该 609 KB 整包字体注入 `<link rel="preload" as="font">`，在首屏以最高优先级与入口 JS、`catalog.json` 及首屏封面图激烈争抢弱网带宽。

### 根因 B：线上音频码率偏高、缺 `ffmpeg` 静默回退且移动端被 `AudioContext` 接管

1. `SourceCode/pipeline/lib/audio-optimize.mjs` 输出 MP3 80k / 128k，且在无 `ffmpeg` 环境静默返回 `null` 退回原始 128k（6.6--8.5 MB）/ 192k（5--6 MB）高码率文件，`deploy-preflight.mjs` 又未校验音频码率，极易将高码率大音频误发上线；跨洋 10--30 KB/s 弱网下 16--24 KB/s 音频码率必然反复重缓冲。
2. `SourceCode/web/src/context/PlayerContext.tsx` 无条件设置 `audio.crossOrigin = 'anonymous'` 并在起播时挂载 `AudioContext.createMediaElementSource(audio)`；在 iOS Safari 与微信 WebView 下，绑定 Web Audio 图会脱离系统原生流媒体硬解管线，导致起播慢、弱网更易爆音或锁屏断音。同时设置 `audio.src` 后多余的 `audio.load()` 会重置部分移动浏览器的缓冲状态。

### 根因 C：移动端封面未分档，首屏强拉 768 px 大图（167--219 KB）

1. `cover-optimize.mjs` 仅输出 768 px（`cover.webp`）与 1024 px（`cover-hd.webp`），手机首屏展示宽度仅 ~300--330 CSS px 却必须下载 ~200 KB 大图（直连耗时 7.5 秒），且即便使用普通 `srcset` 在 3x 高分屏 iPhone 上仍会因 DPR 乘算命中 768 px 档位。

### 根因 D：移动端主线程冷启编译 WebGL、常驻 20 fps 背景 Canvas 拖累上层毛玻璃合成与弱网空闲抢流

1. `SpatialTransitionContext.tsx` 首屏 500--1000 ms 在手机主线程自动调用 `warmUpVortexPortal()` 同步编译 260 行 WebGL 片元着色器，且 `VortexPortalCanvas` 静态打入首屏入口包 `index.js`（+32 KB）。
2. `ApertureBackdrop.tsx` 在移动端保持 20 fps 全屏 Canvas 连续重绘，迫使上方叠加的 `backdrop-blur-xl` 导航栏、控台与浮条每秒 20 次全屏重做高斯模糊；同时移动端仍在主线程同步烘焙亚麻织纹与鼠标 hover 专属的 `256×256` `impastoSheen` 纹理并挂载全屏指针彩蛋画布。
3. `App.tsx` 首屏 500--1200 ms 在移动端同样预拉取 `SpreadReaderPage` / `WorldsGalleryPage` 次页分包（91 KB），与首屏封面和音频争抢有限带宽。

---

## 变更范围（桌面端 100% 保持既有画质与动效无损；移动端全面瘦身提速）

### 1. 中文字体静态固化 + 注释去噪 + 首屏/正文双层 `unicode-range` 拆包

- **`SourceCode/pipeline/lib/font-optimize.mjs`**：
  - `walkUiSourceChars()` 剥离 `/* ... */` 与 `// ...` 源码注释，仅提取真实界面字符；
  - 子集化流程改为「先按字符集子集化，再使用 `fontTools.varLib.instancer` 将可变轴固化为静态 `wght=400` 轮廓，最后输出 WOFF2」，单字重体积直降 ~60%；
  - 将全站字符拆为互不重叠的两档：`editorial`（首屏核心字集：站点元信息、单集标题、歌名、代表歌词句、首页与展厅核心 UI + 基础标点，约 450--500 字，仅 ~75--100 KB）与 `editorialExtra`（正文与完整歌词其余字符，约 800--900 字，~140--175 KB），各生成精确 `unicode-range` 并写入 `manifest.json`（保留完整全站 `charsHash`、`expectedCharCount` 与 `stale` 状态）。
- **`SourceCode/web/vite.config.ts`**：
  - 同时内联 `editorial` 与 `editorialExtra` 的 `@font-face`（均声明 `font-weight: 200 900` 匹配全站字重，并附带对应 `unicode-range`）；
  - 仅对极轻的 `editorial` 核心包输出 `<link rel="preload" as="font">`，绝不预加载 `editorialExtra` 正文包，由浏览器进入单篇阅读页时按需拉取。

### 2. Web 音频转码 AAC-LC `.m4a`（`+faststart`）与码率门禁

- **`SourceCode/pipeline/lib/audio-optimize.mjs` & `SourceCode/pipeline/sync-site.mjs`**：
  - `optimizeAudioFile()` 支持输出 AAC-LC `.m4a`（`-c:a aac -ar 44100 -movflags +faststart -map_metadata -1`）：Web 朗读 `audio.m4a` 采用 **64 kbps**（仅需 8 KB/s 即可流畅播），Web 原声曲 `theme-song.m4a` 采用 **96 kbps**（仅需 12 KB/s）；保留 `episodes/<slug>/dist/*.mp3` 母版与歌词 SHA-256 时间轴完全不动；
  - 当本地缺少 `ffmpeg` 或转码失败时输出显式告警，不再静默吞错；
  - `sync-site.mjs` 自动透出 `.m4a` 文件名与 8 位 `?v=` 哈希（兼容 `--skip-copy`），`buildRssXml()` 自动识别 `.m4a` 为 `audio/mp4`。
- **`SourceCode/pipeline/lib/deploy-preflight.mjs`**：
  - 新增音频平均码率门禁（朗读 `<= 96 kbps`、原声曲 `<= 144 kbps`）与字体体积门禁（首屏核心包 `<= 120 KB`、中文字体总计 `<= 320 KB`），并校验 `editorialExtra` 物理文件与 `coverSmUrl`（`<= 110 KB`）一致性。

### 3. 移动端 512 px 封面小档与严格按断点单图加载

- **`SourceCode/pipeline/lib/cover-optimize.mjs` & `sync-site.mjs` & `types/podcast.ts`**：
  - 生成第三档 `cover-sm.webp`（`<= 512 px`, `quality=78`，约 50--85 KB），在 `catalog.json` 透出向后兼容可选字段 `coverSmUrl`（带 8 位 `?v=`）；
  - `vite.config.ts` 通过 `media="(max-width: 767px)"` 仅在手机预加载 `cover-sm.webp`，通过 `media="(min-width: 768px)"` 在桌面预加载 `cover.webp`，彻底避免 3x 高分屏 iPhone 回落下载 768 px 大图；
  - `CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`、`WorldsGalleryPage.tsx`、`AlbumSleeveCard.tsx`、`AlbumFloatingBar.tsx`、`ArtworkLightbox.tsx` 与 `DarkroomImmersionOverlay.tsx` 在移动端（`< 768 px`）统一通过 `resolveEpisodeCoverUrl(..., isMobileViewport)` 使用 `coverSmUrl` 作为展示图与模糊底图同源输入（零重复下载），点击放大灯箱仍平滑升级至 `1024 px` `cover-hd.webp`。

### 4. 移动端播放与 GPU 渲染减负（桌面端 100% 保持原体验）

- **`SourceCode/web/src/context/PlayerContext.tsx`**：
  - 移动端（`isCompactViewportOrTouch()`）跳过 `AudioContext.createMediaElementSource(audio)` 接管与无条件 `crossOrigin = 'anonymous'` 设置，直走系统原生流媒体硬件解码，声画律动自动交由既有 `AudioRhythmAnalyzer` 时间轴包络驱动；
  - 去除 `audio.src = resolved` 后紧接 `audio.play()` 前的冗余 `audio.load()`，避免重置部分移动浏览器缓冲状态。
- **`SourceCode/web/src/components/ApertureBackdrop.tsx` & `CinemaEntrancePage.tsx` & `SpatialTransitionContext.tsx` & `App.tsx`**：
  - 移动端 `ApertureBackdrop` 绘制首帧高质量静态光影与浮尘后自动停止 20 fps 连续 `rAF` 重绘，并跳过亚麻织纹像素循环；
  - 移动端固定顶栏、双轨控台与底部浮条使用高质感深暗房半透背景（`lg:backdrop-blur-xl` 仅桌面端启用全屏实时毛玻璃）；
  - 移动端跳过鼠标 hover 专属 `getImpastoSheenTexture()` 256×256 同步纹理烘焙与 `CinemaPointerPlayground` 挂载；
  - 将 `VortexPortalCanvas` 拆为按需懒加载分包：桌面端仍在首屏空闲期完成分包加载与 WebGL 预热（保持首点 `< 350 ms` 零滞顿），移动端不下载、不编译 WebGL 着色器，转场改走极轻纯 GPU 渐变过渡；
  - `App.tsx` 移动端与省流模式（`saveData`）跳过首屏自动预拉次页 JS 分包，避免与首屏封面和音频争抢带宽。

---

## 验收方式

1. `node SourceCode/pipeline/sync-site.mjs` 重建全站静态字体双层子集、三档封面与 AAC `.m4a` 音频；
2. `node --test SourceCode/pipeline/test/pipeline.test.mjs` 全绿（新增静态双层字体、AAC 转码、三档封面与 preflight 码率/字体预算单测）；
3. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 通过；
4. `node SourceCode/pipeline/lib/deploy-preflight.mjs` 全部门禁通过；
5. `pnpm --dir SourceCode/web run test:e2e` Playwright Chrome 全量回归全绿（含移动端首屏仅拉取 `cover-sm.webp` 且零重复请求、零提前拉取正文扩展字体、`.m4a` 播放正常等断言）；
6. 生产预览下亲自审阅桌面 `1440×900` 与移动 `390×844` 真机截图，确认视觉画质与交互体验无损。

## Agent 自检

- **分类**：Type-D（移动端加载、渲染与弱网缓冲深度性能优化，含增量向后兼容的可选字段 `coverSmUrl` 与 `.m4a` Web 音频输出）；同步更新 `Document/architecture.md` 第 2.3 / 3 / 5 节与 `AGENTS.md` 说明。
- **契约与打包**：零新增 npm 运行时依赖，不改 `episodes/<slug>/dist/` 原始音频母版与歌词 SHA-256 对齐链路，Cloudflare Pages 项目 `being-podcast` 部署形态保持不变。

## 代码审查

只读复核本提案全部 26 处变更文件与构建产物（`git diff --check` 无空白异常，无遗留调试代码，未触碰既有未提交业务内容与 `episodes/*/dist/*.mp3` 母版）：

1. **字体拆包与 `unicode-range` 正确性**：`font-optimize.mjs` 先剥离 `.ts/.tsx` 注释（实测剔除 581 个注释汉字），再经 `fontTools.varLib.instancer` 固化 `wght=400` 并按严格互斥集合拆出 `noto-serif-sc-core`（475 字，101.3 KB）与 `noto-serif-sc-extra`（947 字，174.7 KB），`buildUnicodeRangeCss()` 过滤 `< 0x20` 控制符并输出规范 `U+XXXX-YYYY` 格式；`dist/index.html` 仅 `preload` 核心包与 `cormorant-garamond-500`，未预加载扩展包。
2. **音频转码与元数据一致性**：`audio-optimize.mjs` 统一输出 `+faststart` AAC-LC `.m4a`（7 期朗读实测 `63.0--66.5 kbps`，原声曲 `98.1--98.9 kbps`），缺失 `ffmpeg` 时显式告警且不覆写原始 `.mp3` 母版；`sync-site.mjs` 在 `--skip-copy` 模式下也能保留既有 `coverPalette` 并回填 `.m4a` 与 `cover-sm.webp` 版本指纹；`rss.xml` 正确标注 `type="audio/mp4"`。
3. **移动端渲染减负与桌面无损边界**：`ApertureBackdrop` 移动端绘制首帧静态光影并停转连续 `rAF`、响应 `resize`/色板变更重绘且跳过亚麻织纹；`SpatialTransitionContext` 拆出独立 `VortexPortalCanvas` 分包（22.49 KB），移动端零下载零 WebGL 编译，桌面端保持空闲预热与首点 `< 350 ms` 无损转场；`CinemaPointerPlayground`（13.11 KB）与 `getImpastoSheenTexture()` 仅桌面挂载；`PlayerContext` 移动端跳过 `AudioContext.createMediaElementSource` 且不设 `crossOrigin`（桌面端原有 `isSameOriginAudioUrl` 守卫保持一致）；所有固定浮层与控台毛玻璃收束至 `lg:backdrop-blur-*`。
4. **实测与回归验证**：
   - `node SourceCode/pipeline/sync-site.mjs`：7 期节目完整重建，`coverPalette`、`cover-sm.webp`（49.0--71.3 KB）、`.m4a` 与 `static-split-v2` 字体就绪；
   - `node --test SourceCode/pipeline/test/pipeline.test.mjs`：**38/38 通过**；
   - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`：零错误通过（入口 `index.js` 由 243.1 KB 降至 214.85 KB，移动首屏实测传输约 **420.7 KB**，较此前约 1,061 KB 下降 **60.3%**）；
   - `node SourceCode/pipeline/lib/deploy-preflight.mjs`：全部架构、缓存、码率与字体预算门禁通过（`7 期节目，catalog v=afee82d1`）；
   - `pnpm --dir SourceCode/web run test:e2e`：Playwright Chrome **19/19 通过**，已逐张人工查验 `mobile-390-cinema-home.png`、`mobile-390-worlds-spectrum.png`、`mobile-390-spread-music.png`、`desktop-worlds-gallery.png` 与 `desktop-first-click-vortex-mid.png`，画质、色板索引与动效均正常。
5. **非阻塞观察**：`deploy-preflight.mjs` 检测禁止预加载扩展字体的正则假设 `<link>` 中 `rel="preload"` 位于 `href` 之前（当前 Vite 插件输出顺序固定满足）；后续如需兼容任意属性顺序可改为先匹配 `<link\b[^>]*>` 再分别判定属性。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0028.md')"
  - id: regression
    desc: 管线测试、部署门禁、类型检查、生产构建与端到端测试通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build && node SourceCode/pipeline/lib/deploy-preflight.mjs && pnpm --dir SourceCode/web run test:e2e
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0028.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0028（移动端加载、渲染与弱网缓冲第一梯队深度优化 Type-D）？
    options:
      - id: pa-approve
        choice: 批准并归档
        status: pass
      - id: pa-revise
        choice: 修改方案
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂不采纳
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
    note: 已归档到 Document\archive\proposal-0028-20261220-merged.md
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
    note: Being 批准 proposal-0028 并授权归档、上线部署与 Git 提交
    by: user
    choice_text: 批准并归档
```

<!-- END_BWF_STATE -->
