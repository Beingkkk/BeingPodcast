# proposal-0017 首页同步文稿音频双轨体验与暗房点击／移动交互彩蛋

## 变更范围

Type-B。扩展 [design-note.md](../design-note.md) 中 `MH-1`、`MH-2` 及 `VS-1`、`VS-2`、`VS-4` 关于首页（`/`）音频同步与微交互彩蛋的设计基线，覆盖两项新增体验：

1. **首页同步播放文稿音频（双主角平等同步 × 实时文稿字幕 × 四边真色水彩漫洇）**：打破首页仅支持播放原声曲的局限，让文稿朗读与原声曲在首页、`/worlds` 与单篇 `/episode/:slug` 之间保持完全同源的播放控制、视觉材质表达与跨页不断流同步。
2. **首页点击与移动暗房微彩蛋体系**：在不引入任何卡通贴纸、不破坏 `100dvh` 零滚动边界与既有交互的前提下，围绕「暗房光学 × 精密测绘几何 × 声场物理」新增一组指针移动、单击、连击、长按与既有装饰微热区彩蛋。

完整保留 `proposal-0014` 至 `proposal-0016` 已归档的全部成果，不改动任何管线脚本、媒体数据契约（`catalog.json` / `transcript.json` / `rss.xml`）与既有路由，不新增第三方依赖，严格保护工作区既有未提交改动。

---

### 一、首页同步播放文稿音频

#### 1. 首页与灯箱补齐「听我读」平等入口（`CinemaEntrancePage.tsx` + `ArtworkLightbox.tsx`）

- **首页主行动胶囊双主角呼应**：在首页右侧行动组新增与原声曲平等的文稿朗读微胶囊按钮（`data-testid="stage-play-narration-btn"`，含圆形波形 / 暂停内核徽章）：
  - 静默态或播原声曲时：`试听《歌名》` 为象牙白主胶囊，`听我读` 与 `翻开这一篇` 为通透暗房毛玻璃微胶囊（若某篇无原声曲，则 `听我读` 自动升格为主胶囊）；
  - 当聚焦篇正在朗读时：`暂停朗读` 自动升格为象牙白主胶囊，`试听《歌名》` 优雅退为毛玻璃胶囊，清晰呈现当前声道焦点；桌面端保持单行舒展与 `100dvh` 零滚动，移动端自动换行零溢出。
- **原画灯箱同源扩展**：`ArtworkLightbox.tsx` 在画外展签区补齐 `听我读 / 暂停朗读` 入口，赏画期间可自由切换原声曲与 Being 声音朗读。

#### 2. 首页声画舞台 100% 同步单篇朗读视觉与实时文稿句（`CinemaEntrancePage.tsx` + `ApertureDialRail.tsx`）

- **四边真色水彩漫洇 × 暗房显影呼吸**：
  - 首页为聚焦封面按需调用 `extractCoverEdgeColors(coverUrl, palette)`（复用内存缓存，零额外静态产物）；
  - 当聚焦篇处于朗读播放态（`isFocusedNarrationPlaying`）时，`RhythmLightStage` 自动切换为 `mode="narration"` 并传入 12 锚点真实边缘色，呈现与单篇页 100% 同源的「四边真色水彩漫洇 × 湿边水痕潮汐」（零金光、零亮框）；画作图片本体同步启用极克制的暗房显影微呼吸（约 `+5%` 亮度、`+8%` 饱和度上限）；右侧半抽黑胶静默向画框内收拢退后，四角测绘 L 标退回中性象牙细线；
  - 当聚焦篇播放原声曲时，保持既有黑胶滑出旋转 + 香槟金节拍洒光，全站统一「音乐光与星尘 × 朗读水与颜料」双材质语言。
- **实时文稿朗读同步句（零首屏预拉取）**：
  - 严格遵守性能基线：静默浏览首页时**绝不预拉取** `.mp3` 与 `transcript.json`；
  - 仅当聚焦篇进入文稿朗读态（`isFocusedNarrationActive`）时，惰性拉取并内存缓存该篇 `transcript.json`，调用既有 `findActivePosition(transcript, currentTime)` 在首页字幕位（`data-testid="cinema-caption-line"`）实时同步展示当前正在朗读的文稿句子（带柔和平滑切句过渡与极克制朗读状态标识，未开口或加载间隙以摘要兜底）。
- **跨页与刻度尺同步**：
  - 从单篇页播着文稿音频返回首页 `/` 时，音频不断流，首页自动聚焦该篇、展开水彩漫洇并同步当前朗读句子；在首页开启文稿朗读后点击「翻开这一篇」，单篇页无缝接管进度与正文定位；
  - 用户浏览首页其他篇章时，暂停再续播同一声道绝不强行把首页拉回原篇章；
  - 底部 `ApertureDialRail.tsx` 同步显示正在播放音乐或正在朗读的篇章呼吸脉冲指示点（兼容现有 `playingMusicSlug` 并扩展朗读态标识）。

#### 3. 双轨兼容的暗房浮窗控制条（`PlayerContext.tsx` + `AlbumFloatingBar.tsx`）

- **修复朗读暂停即消失的断点**：在 `PlayerContext` 中新增统一浮窗会话保持状态（`isFloatingSession` / 或保持朗读会话活跃直至用户点击 `×` 收起，同时与 `isAlbumSession` 原声全辑连播队列解耦，防止朗读播毕误触发原声连播），确保在首页或展墙听文稿朗读时点击暂停，底部控制条仍温柔驻留，随时可续播、拖动进度、切换倍速或进入单篇。
- **朗读态专属暗房控条排布**：
  - 左侧：显示微缩方框水彩封面（静谧不转黑胶，与音乐态旋转圆胶明确区分）+ 篇名 + `01 · 朗读中 / 已暂停`；
  - 中央：提供 `后退 15 秒` / `播放·暂停` / `快进 15 秒`、循环倍速按钮（`0.8x -- 2x`），若当前篇有原声曲则附一键切换 `原声曲 ↔ 听我读` 轻胶囊；
  - 右侧：保留时间读数、`翻开此篇`（不断流直达单篇正文）与 `×` 收起停止。
  - 音乐态完整保持既有旋转微缩黑胶、上下曲切换、单曲循环与连播体验。

---

### 二、首页「点击 × 移动」暗房微彩蛋体系

坚持「Being 的世界」成年策展美学 -- 纯暗房光学、针管笔测绘几何与微尘物理语汇，零卡通贴纸，60fps 纯 Canvas / CSS 驱动（零 React 高频重渲染），不遮挡主体内容、不打断音频，且严格隔离交互热区。

#### 1. 首页专属光学交互画布（`CinemaPointerPlayground.tsx`）

仅挂载于首页 `/`（不干扰 `/worlds` 与单篇夜读页），以 `pointer-events-none fixed inset-0` 承载以下 4 个克制彩蛋：

- **移动彩蛋 A · 暗房检视微光 × 漂浮微尘引力星链**：
  - 桌面端指针移动时，跟随指针投射一圈极柔和的低不透明度暗房光学检视晕（半径约 `150px`）；
  - 指针靠近画布中的漂浮光学微尘（约 `120px` 半径内）时，微尘受轻柔引力微偏并微微提亮，在指针与邻近 2--3 颗微尘间瞬时勾连 `0.5px` 极细香槟金／篇章主色星图游丝连线，移开后柔和消隐。
- **移动彩蛋 B · 快速划屏慢门光丝（Comet Stroke）**：
  - 仅在指针快速扫过暗房空白区（速度超过阈值）时，拖曳出一道约 `0.7s` 自然消散的纤细香槟金慢门长曝光光丝，并沿切线轻落 2--3 粒极微光尘；日常慢速移动绝不触发，保持静谧。
- **单击空白处彩蛋 · 暗房显影水波涟漪 + 5 连击隐秘手记脉冲**：
  - 单击首页非交互空白区域，落点瞬发双层光学显影涟漪（细象牙白内环 + 当前篇章主色柔光外波）并将附近微尘温柔推开一圈物理波纹，零延迟、绝不阻断既有双击空白画布的测绘准星彩蛋；
  - 若在暗房空白处连续轻点满 **5 次**（间隔 <= `1.8s`），触发一次全屏极轻香槟金细线测绘脉冲波，并在落点旁轻柔浮现一枚暗房手记签（展示当前坐标与一句克制贴合 Being 调性的暗房私语，`2.6s` 后柔和淡出，`data-testid="canvas-streak-note"`）。
- **长按空白处彩蛋 · 慢门曝光引力井（Long-Press Exposure Hold）**：
  - 在首页非交互空白处按住指针左键超过 `380ms`（且位移 `< 10px`），落点张开精密对焦刻度环并实时显示模拟慢门曝光读数（如 `f/1.4 · 0.6s`），周围微尘沿缓旋轨道向指尖汇聚；松手瞬间微尘切线轻散并短暂闪现 `EXP` 锁定微标（约 `0.6s` 淡出），零页面状态副作用。

#### 2. 首页既有建筑装饰的 2 处隐秘点击微彩蛋

- **点击白墨手写艺术字 `Being 的世界`**（`data-testid="cinema-wordmark-trigger"`）：触发一次沿手写墨迹轮廓流动的香槟金重镀扫光，同时右侧副语位置平滑切换闪现一句轮换的 Being 暗房私语短句（共 5 句，克制清醒、零鸡汤，如「左手搭结构，右手留一点颜色与声音。」），`3.4s` 后柔滑复原原副语，绝不撑破 `100dvh` 高度。
- **点击分割丝线右侧香槟金小菱形节点**（`data-testid="cinema-compass-trigger"`）：原本静态装饰的 45° 香槟金空心菱形升级为隐秘「小世界随机罗盘」（Hover 轻旋 `90°` 泛微光）；点击后快速回旋一圈，随机跃迁至另一个小世界并触发暗房背景测绘几何线校准重绘，严格遵循「切篇不自动播放」与不打断当前音频原则。

#### 3. 交互隔离、性能与无障碍兜底

- 所有画布点击／连击／长按事件严格排除 `button, a, input, textarea, select, [role="tab"], [data-no-canvas-dblclick="true"]`，并在灯箱、关于弹层、3D 硬币彩蛋开启时自动静音停用；
- `prefers-reduced-motion: reduce` 下停止高频微尘、光丝与旋转引力井 `rAF`，所有微彩蛋降级为克制静态瞬时反馈，零报错零空转；
- 维持桌面 `100dvh` 零滚动、手机 `320px / 390px` 零横向溢出、回首页满屏零黑边与 `transform: none` 硬约束。

---

## 验收方式

- **首页文稿音频双轨同步验收**：
  - 首页静默首屏零 `.mp3` 与零 `transcript.json` 网络请求；
  - 点击首页 `听我读`，验证按钮升格为主态、`RhythmLightStage` 切换 `data-rhythm-mode="narration"` 与 `data-narration-style="watercolor-bleed"` 且画布像素动态变化、半抽黑胶退回收拢、字幕位实时同步当前朗读文稿句子、底部暗房浮窗控制条升起（支持 `±15s`、倍速、暂停保持驻留、切原声曲与「翻开此篇」不断流进入单篇）；
  - 从单篇页播着文稿朗读点击「← 首页」返回，验证不断流同步聚焦该篇、展开水彩漫洇与实时朗读句；同篇切换到原声曲仍保持黑胶旋转与香槟金节拍洒光。
- **首页点击 × 移动小彩蛋验收**：
  - 移动鼠标与快速划动触发光学画布动态绘制；单击空白画布不阻断双击测绘准星；5 连击空白画布弹出暗房手记签；长按空白画布展开慢门曝光环并松手正常消散；
  - 点击白墨艺术字触发暗房私语轮换并在约 `3.4s` 复原；点击分割丝线右侧小菱形随机切换小世界且不打断当前音频；
  - 在 `prefers-reduced-motion: reduce`、桌面 `1440×900` / 矮屏 `1280×640` 及手机 `390×844` 下均零控制台报错、零溢出。
- **工程与视觉门禁**：
  - `node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并截取首页朗读态（水彩漫洇 + 实时文稿句 + 双轨浮条）与彩蛋态真实 Chrome 截图人工视觉自检通过。

## Agent 自检

- **分类**：Type-B；调整已锁定设计 [design-note.md](../design-note.md) 中首页的音频同步交互与微彩蛋体系，必须经 Being 批准后实施。
- **文档**：批准并实施后同步更新 [design-note.md](../design-note.md)（`MH-1`、`MH-2`、`VS-1`、`VS-2`、`VS-4`、`4. 任务拆分`），归档时追加 [INDEX.md](../archive/INDEX.md)；不改动管线文档与数据契约。
- **契约**：不改动 `catalog.json` / `transcript.json` / `rss.xml` 与既有路由，不新增第三方依赖，完整保护工作区既有未提交改动。
- **打包**：不改变构建命令、产物路径或 Cloudflare Pages 部署形态。

## 代码审查

- **双轨会话与浮窗控条（`PlayerContext.tsx`、`AlbumFloatingBar.tsx`、`WorldsGalleryPage.tsx`、`ApertureDialRail.tsx`、`ArtworkLightbox.tsx`、`SpreadReaderPage.tsx`）**：核对 `isFloatingSession` 与 `isAlbumSession` 解耦，朗读暂停后浮窗保持驻留直至主动收起或静默切篇，且朗读结束不会误触发原声连播；浮窗朗读态改用静谧方框微缩封面并完整提供 `±15s`、倍速循环与一键声道切换，在 `320px / 390px` 窄屏零溢出；底部刻度尺与原画灯箱均已平等支持朗读态。无阻塞问题。
- **首页文稿音频同步与暗房光学彩蛋（`CinemaEntrancePage.tsx`、`CinemaPointerPlayground.tsx`、`design-note.md`）**：核对首页仅在进入朗读态时惰性采样 12 锚点四边真色并惰性拉取缓存 `transcript.json`，严守静默首屏零 `.mp3` 与零 `transcript.json` 预拉取基线；朗读态正确切换四边真色水彩漫洇、画作本体微幅显影呼吸与黑胶静默收拢，字幕位实时同步朗读句子并限 2 行维持 `100dvh` 零溢出；跨页返回首页与切篇不强拉、不自动播放逻辑完整。`CinemaPointerPlayground` 严格过滤所有交互热区与弹层，5 连击暗房手记与双击测绘准星互斥防重叠，空闲自动休眠停止 `rAF`，所有定时器与监听器成对清理，`prefers-reduced-motion` 下静默降级零空转。无阻塞问题。
- **验证与真机视觉自检证据**：`git diff --check` 无空白或补丁错误；`node --test SourceCode/pipeline/test/pipeline.test.mjs`（29/29 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 12/12 通过）；逐帧审阅桌面首页静默态、首页朗读态（四边真色水彩漫洇 + 实时文稿字幕 + 双轨浮条）、首页原声播放态、5 连击暗房手记签、长按慢门曝光刻度环、白墨艺术字暗房私语、原画灯箱及 `390px` 移动端首页朗读态真机截图，确认材质对照清晰、排版克制无溢出，工作区既有未提交改动全部完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0017.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0017.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0017 并按此方案实施首页文稿音频双轨同步与暗房点击／移动交互彩蛋？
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
    note: 已归档到 Document\archive\proposal-0017-20261214-merged.md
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
    note: Being 批准 proposal-0017 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
