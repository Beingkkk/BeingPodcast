# proposal-0022 印象派光影思绪与笔触深化（第二批核心组合）

## 变更范围

Type-B（不改动三页版式骨架，全面向「印象派油画笔触 × 用光影表达思绪」深化升级，共 4 项）。

1. **WebGL 穿越升级为「印象派笔触星涡（Impasto Vortex Portal）」**（`VortexPortalCanvas.tsx`）：
   - 保留既有「居中锐利原画 + 精密香槟金天文星盘 + 唯一池化 WebGL 上下文」骨架；
   - 将外围平滑丝绸渐变星云重写为 GPU 程序化**对数螺旋流场印象派短笔触星涡**：沿对数螺旋切向量化采样流场格元，直接从当集封面纹理采色并叠入冷暖并置色微偏移、猪鬃条纹与厚涂迎光脊线，使进入与退出单篇时呈现「精密天文金环 × 旋转油画笔触星云」的强烈冲突美学；移动端继续使用降采单层分支保障 60fps 流畅。
2. **单篇阅读与朗读驱动的「思绪光影气候（Impressionist Light Climate）」**（`ApertureBackdrop.tsx`、`SpreadReaderPage.tsx`）：
   - 为单篇阅读页接入随阅读滚动进度与朗读时间轴进度协同推进的连续光影进度 `thoughtProgress ∈ [0, 1]`（通过 Motion `useScroll` / `useMotionValue` 驱动，零 React 高频重渲染）；
   - 在 `ApertureBackdrop`（`mode="reader"`）中将暗房隐形主光源演化为「一日天光推移」：开篇偏清冷高角度晨光、中段思绪推演时暖色斜射窗光渐展、尾声温柔沉降回落，并在画作周边与暗房极边缘叠加极克制、缓慢摇曳的印象派斑驳碎光影（Dappled Light，严格绕开正文阅读主轴，保证夜读护眼对比度），`prefers-reduced-motion` 下定格静态单帧。
3. **音乐态重塑为「印象派冷暖融光弧 + 极少量柔焦微光尘（Luminous Impressionist Halo）」**（`RhythmLightStage.tsx`）：
   - 彻底去除离散短划痕线条，守住黑胶圆润精密的声学秩序与「朗读 = 贴边厚涂油画笔触、音乐 = 绕胶流转融光水波」的干净材质对照；
   - 在 `RhythmLightStage` 音乐态中，保留黑胶柔焦光海、香槟银缘呼吸与克制细涟漪，沿黑胶外缘曲率铺陈 3 道无硬边、三层柔焦叠色、冷暖差速流转的印象派色光弧（`primary / secondary / champagne` 柔和融光），配上限 `<= 12` 颗温润柔焦圆光尘（`data-music-style="luminous-arc"`），零划痕、零杂乱。
4. **一键「熄灯听画」沉浸态（Darkroom Immersion Mode）**（新增 `DarkroomImmersionOverlay.tsx` + 接入 `SpreadReaderPage.tsx` 与 `ArtworkLightbox.tsx`）：
   - 在单篇页顶栏与灯箱内提供极克制的「熄灯听画」光圈按钮（同时支持非输入态快捷键 `L` 一键切换，`Esc` 退出）；
   - 开启后正文、导航与常规控台全部退隐至深邃暗房黑底（含微弱亚麻画布织纹与斑驳碎光），屏幕正中聚焦 `1024px` 高清满幅油画与实时同源 `RhythmLightStage`（朗读厚涂笔触呼吸 / 音乐冷暖融光弧），画下仅轻浮当前实时同步的一句朗读正文或正在唱的歌词，底部保留极轻克制的双轨播放/暂停与切轨微控条（`Space` 播放/暂停），不打断既有音频流且手机端零横向溢出。

---

## 验收方式

- **WebGL 印象派笔触星涡**：点击「翻开这一篇」与「← 首页」时，外围可见清晰的旋转短笔触星空星涡与香槟金星盘，连续 9 轮进出仍保持零 WebGL 上下文配额告警与回首页满屏无黑边；
- **单篇思绪光影气候**：滚动单篇正文至开篇 / 中段 / 尾声时，`aperture-backdrop` 光影角度与冷暖氛围按 `thoughtProgress` 平缓演化，且正文阅读区护眼清晰、零高频 React 重渲染；
- **音乐态印象派冷暖融光弧**：首页、单篇与熄灯听画播放原声曲时，黑胶外缘呈现干净顺弧流转的三层冷暖柔焦色光弧与极少量柔焦微光尘（`data-music-style="luminous-arc"`），无细碎划痕、Canvas 帧动态更新正常；
- **一键「熄灯听画」沉浸态**：单篇页点击顶栏光圈钮或按 `L` 键呼出 `darkroom-immersion-overlay`，呈现高清画作、实时声画笔触/光斑、同步字幕与双轨控制，按 `Esc` 退出不断流，桌面与 `390px` 移动端均零横向溢出；
- **自动化回归与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并逐帧审阅真机截图。

## Agent 自检

- **分类**：Type-B；更新 `Document/design-note.md`（不涉及后端管线数据契约改动）。
- **文档**：落地验证后同步更新 [design-note.md](../design-note.md)，待 Being 验收定稿后再执行归档。
- **契约与打包**：零新增依赖、零新增构建命令、零外部付费 API，完全复用现有自托管资源与 `coverHdUrl`。

## 代码审查

- **WebGL 印象派笔触星涡空间转场（`VortexPortalCanvas.tsx`）**：核对 `impastoSpiralLayer()` 通过 `mod(theta + PI, TAU)` 与行间半格错缝消除极坐标接缝与网格感，直采当前封面 `u_tex` 并以 `boostPaintSaturation()` 提纯色温、叠入细密猪鬃刷纹与极细暖金迎光脊线；移动端自动关闭第二细层保持 60fps；首轮视觉自检发现初版椭圆格元偏分散且发灰，已重雕为细长流线缠绕的油画笔触星河并复验通过；连续 9 轮进出单篇仍保持零 WebGL 上下文配额告警与回首页满屏无黑边。无阻塞问题。
- **单篇思绪光影气候与斑驳碎光（`ApertureBackdrop.tsx`、`SpreadReaderPage.tsx`）**：核对单篇滚动进度全程由 Motion `useScroll` + `useSpring` 驱动 `ApertureBackdrop` 三段天光（`dawn` / `noon` / `dusk`）与顶部 `1.5px` 油画主色阅读光丝，零高频 React 重渲染；`DappledLightPatch` 严格避开右侧正文核心区（仅落于左侧画境周边与极右上暗房负空间）确保夜读护眼，且将 `reader-thought-progress` 外层轨道容器与内层 `scaleX` 分离，确保页面顶部零宽度时不触发隐藏误判。无阻塞问题。
- **音乐态印象派冷暖融光弧（`RhythmLightStage.tsx`、`blurBackdrop.ts`）**：核对按 Being 视觉反馈彻底移除细锐划痕短线与孤儿 `createImpressionistLightDabSprite`；黑胶外缘改为 3 道顺应黑胶圆弧、三层柔焦叠色差速流转的印象派冷暖色光弧与上限 `12` 颗柔焦圆光尘（`data-music-style="luminous-arc"`），干净高级、零杂乱划痕，与朗读态厚涂油画笔触（`data-narration-style="impasto-brush"`）相得益彰。无阻塞问题。
- **一键「熄灯听画」沉浸态（`DarkroomImmersionOverlay.tsx`、`SpreadReaderPage.tsx`、`ArtworkLightbox.tsx`）**：核对按需 `lazy()` 独立分包（仅 `4.74 KB` gzip）零污染首屏；打开时自动停用底层 `VinylSleeveArt` 声画画布避免双 Canvas 空转，独享中央 `1024px` 高清原画、同源 `RhythmLightStage`、一行实时同步朗读/歌词思绪浮句与低存在感幽灵控条；支持顶栏光圈按钮、灯箱入口与快捷键 `L` / `Esc` / `Space` 无冲突操控并保留音频不断流，手机 `390px` 零横向溢出。无阻塞问题。
- **首次点击「翻开这一篇」空漩涡 / 首帧延迟根因修复（`VortexPortalCanvas.tsx`、`SpatialTransitionContext.tsx`、`lib/routePreload.tsx`、`App.tsx`、`CinemaEntrancePage.tsx`、`AlbumSleeveCard.tsx`、`SpreadReaderPage.tsx`）**：定位冷启首点空窗的三重根因（`React.lazy` 包装 `VortexPortalCanvas` 与 `SpreadReaderPage` 触发 React 19 首帧 `Suspense` 节流滞顿约 `664ms`；同源封面强设 `crossOrigin='anonymous'` 导致重复请求与约 `278ms` 异步解码；弱网冷启时漩涡开眼早于单篇挂载）。现改为 `VortexPortalCanvas` 静态直连并在 `useLayoutEffect` 同步直用页面已解码封面 `<img>` 零空窗落画；通过 `createPreloadablePage` 固化已预拉取次页引用并叠加悬停/聚焦预热；在 `dive` 模式引入 `u_spin` 连续旋流与 `u_t = 0.55` 开眼前就绪等待保护（上限 `900ms`），彻底消除冷启首点黑屏或漩涡开眼见空。
- **验证与视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `32/32` 通过；`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build`）通过；`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome `15/15`，含新增冷启首点与 `550ms` 弱网分包延迟回归用例）全绿；`git diff --check` 无空白缺陷；亲自逐帧审阅修复后的冷启首点真机录屏帧、WebGL 星涡穿越（进/开/退）、首页与单篇音乐融光弧、单篇暮光气候落款、桌面与 `390px` 移动端「熄灯听画」真机截图，全部通过，工作区既有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0022.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0022.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0022（印象派光影思绪与笔触深化第二批核心组合）？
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
    note: 已归档到 Document\archive\proposal-0022-20261220-merged.md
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
    note: Being 批准按第二批核心组合方向落地
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
