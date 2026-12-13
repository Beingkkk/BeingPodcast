# proposal-0015 单篇播放页结构统一与黑胶／画作实时音频节奏洒光

## 变更范围

Type-B。触及 [design-note.md](../design-note.md) 的 `MH-1`（暗房光学与精工黑胶动效）、`MH-2`（首页 `/` 巨幕黑胶实时节拍洒光）、`MH-4`（单篇播放页 `/episode/:slug` 桌面端与窄屏结构统一重构）及对应验收场景 `VS-1`、`VS-4`、`VS-5`、`VS-6`。

完整保留 `MH-3` 无感分场管线、`catalog.json` / `transcript.json` / `theme-song-timeline.json` / `rss.xml` 数据契约、`MH-5` TIASAILE 紫金猫耳星球 Logo、首屏零音频预拉取与切篇静默不自动播放原则；不引入重型第三方依赖，完整保护工作区既有未提交改动。

本次变更同步解决三个互相咬合的体验问题：消除桌面播放页「左音乐、右文章」两套独立播放器造成的排版割裂感；让音乐播放时的黑胶碟片与文章朗读时的手绘水彩画作拥有真实响应音频节奏的暗房光学洒光效果；并让首页 `/` 巨幕黑胶同步共享这套节奏洒光美学。

### 1. 实时音频节奏分析底座（`PlayerContext.tsx` + `src/lib/audioRhythm.ts`）

- **同源 Web Audio 惰性接入与无声零风险保障**：
  - 延续原生 `<audio>` 与 `preload = 'none'` 首屏零预拉取契约；仅在用户主动触发播放且当前音频 URL 满足同源条件（相对路径 `/` 或与 `window.location.origin` 同源）时，在播放手势中惰性初始化单一 `AudioContext` + `AnalyserNode`（`fftSize = 512`、`smoothingTimeConstant = 0.78`）并直连 `destination`。
  - 若未来媒体切换至未配置 CORS 的外部域名，或浏览器环境不支持 / 阻止 `AudioContext`，原生 `<audio>` 照常播放绝不静默，分析器自动回退至轻盈的节奏包络生成器（procedural fallback），保证视觉优雅过渡且控制台零报错。
  - 通过稳定 ref（如 `getAudioRhythmSnapshot` / 共享分析句柄）供动效层在 `requestAnimationFrame` 中按需采样，**禁止以 60fps 触发 React `setState`**；音频暂停、`document.hidden` 或系统开启 `prefers-reduced-motion` 时立即停止采样循环，零空转耗电。
- **音乐 vs 朗读双声道差异化信号提取（`src/lib/audioRhythm.ts`）**：
  - **音乐节拍特征（`music`）**：分离低频鼓点／贝斯（`40--180 Hz`）与瞬态起落检测（spectral onset / `beatPulse`，快起慢落带物理余韵，避免廉价频闪）、中频旋律厚度（`250--2200 Hz`）与高频空气光泽（`2500--8000 Hz`），输出归一化连续信号 `bass`、`mid`、`high`、`beatPulse`、`energy`。
  - **朗读语调包络（`narration`）**：聚焦人声主频段（`160--3400 Hz`）的频域能量与时域 RMS，采用长平滑双时间常数滤波（开口平滑点亮舒展，句间气口与停顿温柔回落呼吸），输出护眼且贴合语流的 `voiceLevel`、`voiceCadence`、`speechPeak`。

### 2. 音乐播放：黑胶碟片效果与向外洒出节奏光亮（单篇页 + 首页 `/` 巨幕同步生效）

- **声光画布组件（新增 `src/components/RhythmLightStage.tsx`，协同 `CraftVinylDisc.tsx`、`VinylSleeveArt.tsx`、`CinemaEntrancePage.tsx`）**：
  - 采用高 DPI 2D Canvas 轻量化暗房光学层（`pointer-events-none`、柔焦径向梯度与 `screen` 融合，零硬边棱角、零刺眼霓虹或柱状图），严格取用当集封面预计算色盘 `coverPalette.primary` / `secondary` 与香槟暖白 `#F5E8CE`。
- **黑胶碟片本体演奏态增强（`CraftVinylDisc.tsx`）**：
  - 播放音乐时，黑胶从封套右侧更从容地滑出至演奏位并匀速旋转；
  - 碟片表层的美术馆顶射灯「双蝶翼绸缎折射高光」、香槟银外缘倒角亮边与中心圆标金丝圈，通过低开销 CSS 变量（如 `--vinyl-glow`、`--vinyl-sheen-angle`、`--vinyl-rim-boost`）实时响应音乐低中频律动，呈现顶射灯掠过转动音槽的细腻光学呼吸。
- **黑胶向外「洒出光亮」响应节拍**：
  - 以黑胶碟片圆心与外露弧缘为光源，向周围暗房负空间实时洒出三层克制融合光效：
    1. **柔焦节拍光幕与无硬边散射光束（Optical Spill Rays）**：随 `mid + bass` 厚度向暗房背景柔焦漫溢，伴随极柔和的无棱角径向柔光扇束在节拍起伏间舒展；
    2. **重拍光学涟漪（Beat Ripples）**：每次 `beatPulse` 瞬态触发时，从黑胶香槟银外缘轻柔荡开一圈细腻柔焦光环并自然扩散消融；
    3. **切线洒出的微光金尘（Spilled Light Motes）**：随节拍与高频光泽沿唱片旋转切线方向轻轻洒出少量微小香槟金／主题色光尘，在暗房中缓缓漂移淡出（严格限制并发粒子上限，轻盈克制）。
- **全站复用边界**：
  - **单篇播放页（`/episode/:slug`）**：左驻留舞台（及窄屏顶部舞台）完整呈现黑胶演奏态与节拍洒光；
  - **首页暗房巨幕（`/`）**：当前聚焦篇章正在播放原声曲时，巨幕右侧半露黑胶**同步启用同源碟片折光律动与节奏洒光**，保持桌面 `100dvh` 零滚动边界不溢出、不干扰右侧排印可读性；
  - **全部小世界（`/worlds`）**：保持现有黑胶旋转与克制呼吸微光，不做重粒子叠加，确保多卡画墙性能流畅。

### 3. 文章播放：水彩画作四边洒出光亮响应朗读节奏（单篇页）

- **画作居中为唯一光学主角**：文章朗读播放时，黑胶平滑收拢回封套后方静默停转，完整无遮挡的 1:1 满幅手绘水彩真迹成为左侧舞台核心焦点。
- **同色系四边漫射溢光（Painting Edge-Spill Lighting）**：
  - `RhythmLightStage` 自动切换为朗读态（`mode="narration"`）：以画幅四边及画作色温（`coverPalette.primary`、`secondary` 与极柔暖象牙光）为光源，向四周深黑暗房空间柔和洒出大片无棱角 Ambilight 式溢光与轻柔光雾；
  - 明度、光晕扩张范围及四角测绘 L 取景标的微金呼应实时随 `voiceLevel` / `voiceCadence` 起伏 -- Being 朗读语势上扬时画作四周温润点亮并轻盈逸出零星慢升暖光微粒，句间停顿与气口时自然回落呼吸；
  - 光效严格限定在画境舞台与暗房氛围层，长平滑阻尼滤波绝不频闪，确保右侧思源宋体正文始终温润护眼。

### 4. 单篇播放页结构整理（消除桌面音乐与文章割裂感，统一宽窄屏心智）

- **桌面端（`>= 1024px`）升级为「左驻留声光画境与统一双轨控台 × 右舒展正文／歌词舞台」**：
  - **消除双材质割裂与双独立播放器**：移除右栏生硬的独立灰底色板（整页共享同一暗房光学画布，仅留极轻中缝光学细线与柔和正文阅读压光），淘汰桌面端左 `CompanionTrackCard`、右 `NarrationBookmarkBar` 两套互不统属的播放器结构。
  - **左栏（Sticky 驻留，约 `40%--42%`，移出歌词，释放暗房负空间）**：
    - 上方以充裕暗房负空间托举满幅水彩画作、精工黑胶与 `RhythmLightStage` 节奏洒光层（解除原贴边挤压与 `overflow-hidden` 对边缘光晕的生硬裁切）；保留单击封面开高清无字灯箱、双击封面播歌、点击黑胶落针播／停的直觉交互；
    - 下方常驻唯一 **「统一双轨控台」（新增 `src/components/UnifiedTrackConsole.tsx`）**：顶部用暗房分段胶囊平等切换 **`听我读`**（朗读 · 时长）与 **`《歌名》`**（原声曲 · 时长，无歌时优雅降级提示）；下方共享同一套高定播放主钮、2px 象牙白精密进度丝线与静音／音量控制；仅右侧上下文小工具按声道切换（朗读态呈 `±15s` 与 `0.8x--2x` 倍速；音乐态呈单曲循环与全辑上下曲切歌）。
  - **右栏（自然滚动舒展主舞台，约 `58%--60%`）**：
    - 顶部统一呈现本篇坐标（编号、日期、朗读时长、可选飞书原文链接）、思源宋体大标题与细金竖线导语（归属整篇作品而非单栏）；
    - 导语下方设置极简暗房下划线内容页签：**`文章正文`** | **`同情绪歌词`**（本篇含歌词时显示）；
    - **已确认的联动与共存规则**：
      - 默认进入单篇或切换至下一篇时静默停留在 **`文章正文`**（遵循不自动播放契约）；
      - 当用户触发播放原声曲（通过左栏双轨控台切至原声曲并播歌、点击黑胶、双击封面、从首页／展厅连播「翻开此篇」，或点击文末「读完听歌」卡）时，右侧**自动切换至「同情绪歌词」**，在宽裕暗房舞台上以舒展的思源宋体字号、行距、逐行高亮与自动居中跟随呈现歌词，彻底告别原先左下角窄缝挤压；
      - 听歌过程中，用户随时可一键点回 **`文章正文`**，**音乐保持不断流**，自由边听歌边默读文章；在正文页单击任意句子则平滑切回 Being 声音朗读并精准跳播（保留双击正文抄录金句彩蛋）。
- **窄屏与手机端（`< 1024px`）复用同源组件与统一心智**：
  - 顶部声光画境（插画 + 黑胶 + 节奏洒光）→ 标题与导语 → `UnifiedTrackConsole` 统一双轨控台 → 下方内容切换（播原声曲自动切至舒展歌词，可一键切回文章正文），滚离顶部后继续保留紧凑单行底部迷你控条；确保 `320×844` 与 `390×844` 零横向溢出。
- **清理孤儿组件**：确认 `CompanionTrackCard.tsx` 与 `NarrationBookmarkBar.tsx` 全局无其他引用后予以移除，避免死代码残留。

## 验收方式

- **桌面播放页结构与联动（`1440×900` / `1280×800`）**：打开 `/episode/:slug`，左驻留区仅呈现「声光画境 + 单一统一双轨控台」（不再挤压歌词，无双播放器打架与双材质色板割裂）；默认静默展示右侧「文章正文」；点击播放原声曲（或从首页／展厅连播「翻开此篇」）后，右侧自动切至舒展的「同情绪歌词」并逐行高亮跟随，此时一键切回「文章正文」音乐不断流；单击正文任意句子平滑切回朗读并定位跳播；切篇保持静默不自动播放。
- **双模式音频节奏洒光**：
  - 播放音乐时，单篇页与首页 `/` 的黑胶碟片滑出旋转、顶射灯高光与外缘亮边随音频律动，且从碟片外缘向外洒出同色系柔焦节拍光亮与光尘（验证 Canvas 像素在播歌期间随时间真实动态变化，暂停后平稳收敛）；
  - 播放文章朗读时，单篇页黑胶平稳退回停转，满幅水彩画作四边随朗读人声起伏向外洒出温润同色系光亮（验证 Canvas 像素在朗读期间随时间真实动态变化，暂停后平稳收敛）。
- **无障碍、性能与窄屏零溢出**：开启 `prefers-reduced-motion` 后旋转与节奏洒光静态降级、控制台零报错；首页保持桌面 `100dvh` 零纵向溢出；手机 `320×844` 与 `390×844` 下单篇页、首页与展厅均无横向溢出；首屏零音频预拉取。
- **工程门禁与视觉自检**：更新 Playwright Chrome 端到端测试覆盖统一双轨控台、播歌自动切歌词及不断流切回正文、首页与单篇黑胶／画作洒光动态与 `prefers-reduced-motion` 降级；执行 `pnpm --dir SourceCode/web run test:e2e`、`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit`、`pnpm --dir SourceCode/web run build` 全绿，并截取桌面首页（播歌态）、桌面单篇（音乐态 / 朗读态 / 边听歌边读文）与手机端真实页面截图人工视觉自检通过。

## Agent 自检

- **分类**：Type-B；触及已锁定设计 `Document/design-note.md` 的单篇播放页布局架构、双轨控台、首页与单篇声光交互及验收场景，必须经 proposal 获批后实施。
- **文档**：批准并实施后同步更新 `Document/design-note.md`（MH-1、MH-2、MH-4、VS-1/4/5/6 与核心模块清单），归档时追加 `Document/archive/INDEX.md`；不改动管线文档与数据契约。
- **契约**：完整兼容现有 `catalog.json`、`transcript.json`、`theme-song-timeline.json`、`rss.xml` 及全站既有路由，不新增重型第三方依赖，保护工作区既有未提交改动。
- **打包**：不改变 Vite 构建命令、产物目录或 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态。

## 代码审查

- **音频实时分析与静音兜底（`audioRhythm.ts`、`PlayerContext.tsx`）**：确认 `AudioContext` + `AnalyserNode`（`fftSize = 1024`）仅在用户主动触发播放且音频 URL 满足同源校验时惰性创建并直连 `destination`，首屏维持 `preload = 'none'` 零预拉取；`sampleAudioRhythm` 按帧缓存且只经 ref 采样、绝不触发 React 高频重渲染；组件卸载时正确关闭 `AudioContext`；跨域或受限环境下原生 `<audio>` 照常出声并平滑回退至时间轴包络。无阻塞问题。
- **黑胶／画作双模式节奏洒光（`RhythmLightStage.tsx`、`CraftVinylDisc.tsx`、`VinylSleeveArt.tsx`、`CinemaEntrancePage.tsx`）**：确认通过外层定位容器 + 内层 100% 铺满 Canvas 解决替换元素默认 `300×150` 尺寸裁切，音乐光束采用无硬边椭圆径向柔光并叠加边缘 `destination-in` 柔焦渐隐兜底；音乐态黑胶滑出旋转、顶射灯高光与外缘亮边同步律动并洒出节拍涟漪与切线金尘（单篇页与首页 `/` 巨幕同步生效）；文章朗读态黑胶静默收拢，画作四边随人声主频段洒出温润 Ambilight 溢光与慢升浮光；暂停自动平滑收光停转，`prefers-reduced-motion` 下定格静态单帧且零 rAF 空转。无阻塞问题。
- **单篇播放页结构统一与孤儿组件清理（`UnifiedTrackConsole.tsx`、`SpreadReaderPage.tsx`、`LyricsView.tsx`、`index.css`、`design-note.md`）**：消除桌面端左音乐卡／右朗读条双独立播放器与右栏独立灰底色板割裂；左驻留舞台集中承载充裕负空间的声光画境与唯一 `UnifiedTrackConsole`（桌面／窄屏同源，音乐与朗读共享音量控制与精密进度丝线，上下曲切歌同步切篇不冲突）；右页统一标题导语与 `文章正文 | 同情绪歌词` 舒展舞台（播歌自动切至大字号居中跟随歌词，一键切回正文音乐不断流，点句即切回朗读跳播）；修复 `320px` 极窄屏下迷你底栏按主控台真实滚出视口触发，避免双控条并存；确认 `CompanionTrackCard.tsx` 与 `NarrationBookmarkBar.tsx` 全局零引用后已移除；同步更新 `Document/design-note.md`，工作区既有未提交改动全部完好保留。无阻塞问题。
- **验证与视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`（29/29 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 11/11 通过，覆盖首屏零音频预拉取、首页与单篇黑胶／画作 Canvas 动态像素变化、播歌自动切歌词及不断流切回正文、歌词跨段跟随／手动滚离／回正／回顶、`prefers-reduced-motion` 静态降级与 `320px/390px` 零溢出），并逐帧人工核对桌面首页播歌态、桌面单篇音乐态／边听歌边读文态／朗读态／歌词跟随态及 `390px` 移动端真机截图。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0015.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0015.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0015 并按此方案实施单篇播放页结构统一与黑胶／画作实时音频节奏洒光？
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
    note: 已归档到 Document\archive\proposal-0015-20261213-merged.md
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
  code-review-passed:
    status: pass
    choice: passed
    note: ""
    by: machine
  committed:
    status: fail
    choice: failed
    note: "warning: in the working copy of '.b_workflow/state.yaml', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0015 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
