# proposal-0021 暗房油画笔触呼应与第一批高回报前端优化

## 变更范围

Type-B（前端视觉材质升级、朗读态笔触动效、排印微处刮刀强调、首页冗余入口减法与双档高清灯箱赏画）。

1. **朗读态升级：从「水彩漫洇」改为「厚涂印象派短笔触呼吸（Impasto Brush Spill）」**（`blurBackdrop.ts`、`RhythmLightStage.tsx`、`VinylSleeveArt.tsx`、`CinemaEntrancePage.tsx`）：
   - 在 `blurBackdrop.ts` 新增离屏油画厚涂笔触图章生成器 `createImpastoStrokeSprite()`，预烘焙带猪鬃毛刷纹、干刷飞白首尾与厚涂颜料脊线侧光的宽平刀/短点彩两档笔触贴图（仅随边缘色盘变化烘焙一次，60fps 零每帧重算）；
   - 将 `RhythmLightStage` 朗读态由圆雾与湿边水痕升级为 `drawImpastoBrushSpill`：复用 12 锚点四边真色采样，沿画作四边以自然有机斜向铺陈厚涂笔触底晕与定向短笔触群，随人声语流与气口微幅推刷显影、停顿回落暗房，并在语流微峰处刷出少量克制的点彩短笔触，与音乐态黑胶顶光洒光形成「一笔一光」材质对照；
   - `data-narration-style` 升级为 `impasto-brush`，同步清理首页彩蛋文案与样式中的旧版「水彩」措辞；`prefers-reduced-motion` 下定格静态厚涂四边笔触单帧。
2. **暗房基底升级：亚麻画布微织纹 + 印象派笔触感背景光场**（`blurBackdrop.ts`、`ApertureBackdrop.tsx`、`index.css`）：
   - 升级 `bakeBlurredBackdrop()` 离屏烘焙：在 `128×128` 离屏画布中对原画做适度柔化后，叠加定向斜向宽平头刷印象派色块笔触层再轻柔融合，使暗房背景既保持夜读护眼柔焦，又隐约保留与封面真迹同源的油画块面笔触方向感；
   - 新增一次性离屏无缝平铺的暗色亚麻画布经纬织纹贴图（`getLinenCanvasTexture()`），以极克制低透明度覆盖于 `#0A0B0E` 暗房基底，消除纯数字黑底的平涂感且零实时 SVG Filter GPU 开销。
3. **排印微处的「一抹刮刀色」与封面厚涂侧光**（`BrushStrokeAccent.tsx`、`TranscriptView.tsx`、`LyricsView.tsx`、`SpreadReaderPage.tsx`、`CinemaEntrancePage.tsx`、`index.css`）：
   - 新增轻量 `BrushStrokeAccent.tsx`，提供极克制、随当集 `coverPalette` 自动染色的干刷刮刀笔锋细线与竖向短抹；
   - 精准嵌入三处高频视觉微点：单篇正文当前朗读句采用支持跨行自然不断裂（`box-decoration-break: clone`）的油画主色干刷底托替代冰冷纯色矩形；单篇导语与歌词当前行采用细收尖刮刀竖抹；单篇 `文章正文 | 同情绪歌词` 激活底线、正文文末日期落款引线与首页标题分割线升级为收尖刮刀笔锋细线；
   - 首页封面 3D 微倾侧光层叠加极克制斜向厚涂笔触微反光纹理，悬停划过时浮现油彩堆叠脊线侧光质感。
4. **首页首屏减法与双档高清封面灯箱赏画**（`CinemaEntrancePage.tsx`、`ArtworkLightbox.tsx`、`cover-optimize.mjs`、`sync-site.mjs`、`podcast.ts`）：
   - 首页右侧底部移除与顶栏 `全部小世界` 重复的「浏览全部 N 个小世界」冗余链接，并拉大双主角行动按钮组主次视觉层级，使 1024--1440px 视口更从容透气；
   - 保持 `cover.webp`（`<= 768px / quality 86`）作为首屏与画墙主图守住 `< 260 KB` 移动加载红线，同时由 `cover-optimize.mjs` 与 `sync-site.mjs` 为高分辨率原画生成 `cover-hd.webp`（`<= 1024px / quality 84`）并在 `catalog.json` 向后兼容透出可选字段 `coverHdUrl`；仅在打开 `ArtworkLightbox` 鉴赏原画时惰性叠加高清版，零首屏流量增加。

---

## 验收方式

- **视觉与动效验证**：
  - 首页 `/` 桌面 `1440×900` 保持 `100dvh` 零纵向溢出，暗房可见极克制亚麻画布微织纹与笔触感油画背景，首页冗余「浏览全部」入口已移除、行动按钮主次清晰；
  - 首页与单篇页开启「听我读」后，`rhythm-light-canvas` 呈现四边真色厚涂短笔触呼吸（`data-narration-style="impasto-brush"`），与音乐态黑胶顶光形成鲜明「一笔一光」对照；
  - 单篇页当前朗读句干刷底托、导语/歌词刮刀竖抹、页签激活线与文末落款笔锋细线排印优雅护眼；
  - 单击封面打开 `ArtworkLightbox` 惰性加载 `cover-hd.webp`（`1024px`），且静默首屏绝不预拉取 `cover-hd.webp` 与音频；
  - 亲自审阅 Playwright 桌面与 `390px` 移动端真机截图。
- **自动化回归**：
  - `node SourceCode/pipeline/sync-site.mjs`
  - `node --test SourceCode/pipeline/test/pipeline.test.mjs`
  - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`
  - `pnpm --dir SourceCode/web run test:e2e`

## Agent 自检

- **分类**：Type-B；涉及 `Document/design-note.md`（朗读态笔触化、暗房亚麻与笔触背景、排印微处刮刀强调、首页精简与双档高清灯箱）及 `Document/architecture.md`（可选字段 `coverHdUrl`）。
- **文档**：落地验证通过后同步更新 [design-note.md](../design-note.md) 与 [architecture.md](../architecture.md)，待 Being 本地验收定稿后再执行归档与提交。
- **契约与打包**：`coverHdUrl` 为纯可选向后兼容字段，首屏 `cover.webp` 体积与零预拉取契约完全不变；严格保护工作区既有未提交改动。

## 代码审查

- **暗房亚麻画布微织纹与笔触光场（`blurBackdrop.ts`、`ApertureBackdrop.tsx`、`index.css`）**：核对 `bakeBlurredBackdrop()` 升级为 `144×144` 离屏一次性烘焙（两轮温和柔化 + 144 锚点交错斜向宽平头刷色块合成 + 一轮轻柔收边），完全避免实时全屏 CSS filter 与老旧浏览器 `roundRect` 兼容性问题；`getLinenCanvasTexture()` 与 `getImpastoSheenTexture()` 均为模块级单次生成复用，零实时 SVG Filter GPU 重算，阅读页自动压低透明度护眼。无阻塞问题。
- **朗读态四边真色厚涂油画短笔触呼吸（`RhythmLightStage.tsx`、`blurBackdrop.ts`）**：核对 `createImpastoStrokeSprite()` 采用有机柔边油彩底团 + 16 道弧形猪鬃笔丝 + 局部短脊高光，无规整长方条感；`drawImpastoBrushSpill()` 复用 12 锚点四边真色采样并沿四边紧贴画框铺陈 36 笔交错叠压笔触与克制气口点彩短触，60fps 帧循环内纯 `drawImage` 零每帧分配，`prefers-reduced-motion` 下定格静态四边笔触单帧；首轮视觉自检发现初版笔触离画框略远有黑缝，已重雕为紧咬画框连绵溢出的油画毛边并复验通过。无阻塞问题。
- **排印微处刮刀笔触与首页减法（`BrushStrokeAccent.tsx`、`TranscriptView.tsx`、`LyricsView.tsx`、`SpreadReaderPage.tsx`、`CinemaEntrancePage.tsx`）**：核对导语与歌词当前行使用收尖 `BrushStrokeBar`、页签激活底线／文末落款引线／首页分割线使用 `BrushStrokeRule`、正文当前朗读句使用支持跨行连续（`box-decoration-break: clone`）的 `.transcript-brush-active` 干刷色托，并顺手将句子焦点环改为 `focus-visible:ring-1` 消除鼠标点击跳播时的硬方框同时保留键盘无障碍焦点；首页已移除与顶栏重复的底部展厅链接并拉开按钮主次权重，清理旧版「水彩边缘」彩蛋文案。无阻塞问题。
- **双档高清封面灯箱赏画（`cover-optimize.mjs`、`sync-site.mjs`、`ArtworkLightbox.tsx`、`podcast.ts`、`pipeline.test.mjs`）**：核对 7 期 `cover.webp` 保持 `768px / q=86`（`167--219 KB`，稳守移动端 `< 260 KB` 红线），同步于同进程产出 `cover-hd.webp`（`1024px / q=84`，`273--352 KB`）并经可选字段 `coverHdUrl` 透出；`ArtworkLightbox` 仅在打开时惰性叠加高清图，首屏零预加载。无阻塞问题。
- **验证与视觉自检证据**：`sync-site.mjs` 同步 7 期节目与双档封面通过；`node --test SourceCode/pipeline/test/pipeline.test.mjs` `31/31` 通过；`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build`）通过；`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome `13/13`）全绿，精修后再次执行构建、单测与定向单篇朗读用例复验通过；亲自审阅桌面与 `390px` 移动端真机截图，确认四边厚涂油画笔触贴合画框、正文跨行干刷色托纯净无框、首页零纵向溢出且既有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0021.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0021.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0021（暗房油画笔触呼应与第一批高回报前端优化）？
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
    note: 已归档到 Document\archive\proposal-0021-20261220-merged.md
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
    note: Being 明确指示实施第一批高回报组合并在本地验证
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
