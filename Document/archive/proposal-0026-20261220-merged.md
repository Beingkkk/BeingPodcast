# proposal-0026 单篇收折检索栏、自托管高对比衬线拉丁体配对与关于弹层／静默赏光收口

## 变更范围

Type-B（不增加首页常驻视觉元素，以结构减法、双语字体微雕与暗房收口打磨全站至画册级完整度）。

1. **单篇正文收折检索栏，还首句以纯粹（`SpreadReaderPage.tsx`、`TranscriptView.tsx`）**：
   - 移除 `文章正文 | 同情绪歌词` 页签下方常驻的 `52px` 检索输入框与「朗读跟随」横条，让导语与页签线下方直接舒展呈现正文第一段，还长文开场以画册扉页气口；
   - 将「检索」与「朗读跟随」收拢为页签栏最右侧两枚极轻暗房图标钮（保留 `data-testid="transcript-search-toggle"`、`data-testid="transcript-follow-toggle"` 与完整 `aria-label` / `aria-pressed` / `aria-expanded` 语义）；
   - 点击放大镜图标或在正文态按 `/` 键平滑展开极细暖金下划线检索抽屉（自动聚焦输入框，实时显示 `匹配 N 句` 计数与清空钮，按 `Esc` 收起并归还焦点）；朗读播中滚离当前句时在图标旁浮出「回到当前句」微胶囊；
   - 切换篇章时自动重置检索词并收折检索抽屉，避免跨篇残留；`prefers-reduced-motion` 下瞬时展开／收折。
2. **自托管高对比画册衬线拉丁体配对（`SourceCode/config/fonts/`、`font-optimize.mjs`、`vite.config.ts`、`index.css`、`quotePostcard.ts`）**：
   - 引入开源 SIL OFL `Cormorant Garamond` 拉丁子集 WOFF2（`500` / `600` 双字重，单文件仅约 `18--20 KB`，100% 离线自托管、零外部字体 CDN 请求）；
   - 扩展 `SourceCode/pipeline/lib/font-optimize.mjs` 与 `SourceCode/web/vite.config.ts` 的字体清单打包与 `@font-face` 内联机制：以独立家族名 `"Being Editorial Latin"` 精准绑定 `unicode-range: U+0020-007E, U+00C0-00FF`（严格排除中文共享全角引号 `“”‘’`、省略号 `……` 与间隔号 `·`，确保所有中文标点继续由 `Noto Serif SC` 的 `palt` 光学收紧处理），并配以光学 `size-adjust` 与 `font-weight` 区间映射（`200..450` 映至 `500` Medium 防止纤细发虚，`451..900` 映至 `600` SemiBold 稳住中粗重量）及 `lnum` 等高数字特性；
   - 将 `.font-editorial` 与 `.font-editorial-title`（含金句画签 Canvas 字体栈）升级为 `"Being Editorial Latin", "Noto Serif SC", ...`，使标题与长文中的 `AI`、`FDE`、`OPC`、`Agentic Engineering` 等英文词呈现艺术刊物级高对比刀锋衬线质感，而 UI 刻度与数字仍稳居 `.font-num-tabular`。
3. **「关于」暗房画册扉页弹层焕新 + 单篇静默默读赏光收口（`AboutModal.tsx`、`VinylSleeveArt.tsx`、`CinemaEntrancePage.tsx`、`WorldsGalleryPage.tsx`、`SpreadReaderPage.tsx`）**：
   - **「关于」弹层气质全面收口**：告别旧版冷蓝灰 `#0E1016` 底板、机械四角 L 标、右上静态圆环星轨十字水印与圆点-直线-菱形几何分割线；改以全站统一的深暖墨炭 `#111013` 基底叠入离屏无缝深色亚麻画布织纹（复用 `getLinenCanvasTexture`）、由当前在展油画主次色与暖烛光融合的左上「画室斜窗柔光洗墙」，以及 `BrushStrokeRule` / `BrushStrokeBar` 印象派油画刮刀笔锋分割与导语竖抹；传入当前聚焦篇章 `coverPalette` 让 `BeingWorldWordmark` 刮刀锋与弹层微光随当前画作同频（点击弹层内 `Being 的世界` 也可重落暖金笔锋），将自述文字与「个人主站 / 公开工程笔记 / 双邮箱」入口卡片重塑为温润画册扉页与暗房索引卡，文末落一枚极轻矢量手写 `Being` 落款印记；完整保留零二维码、原色猫耳星球 Logo、直邮／一键复制与 `Esc` 归焦契约；
   - **单篇静默默读赏光收口**：单篇页 `/episode/:slug` 在既不播歌也不播朗读的静默默读态下，复用页面已有 `smoothReadProgress`（零额外滚动监听与零 React 重渲染），在左侧厚涂油画真迹内层投射一缕极克制、随阅读推进自左上向右下柔和漫移的「画室台灯掠射微光（`data-testid="silent-reading-sheen"`）」，并在音频起播瞬间平稳退场把舞台交给 `RhythmLightStage`；`prefers-reduced-motion` 下定格静谧单帧。

---

## 验收方式

- **单篇正文收折检索栏**：打开 `/episode/:slug` 初始仅见页签栏右侧极轻检索／跟随图标，页签线下方直接呈现正文首句、零常驻输入框阻隔；点击放大镜图标或按 `/` 键展开检索框并自动聚焦，输入关键词显示 `匹配 N 句` 与正文高亮，按 `Esc` 收折且归还焦点；朗读跟随开关可切换。
- **自托管高对比衬线拉丁体**：`sync-site.mjs` 生成带 `editorialLatin` 哈希项的 `public/fonts/manifest.json`，构建后 `dist/index.html` 内联 `"Being Editorial Latin"` 的 `@font-face`（带 `unicode-range` 与 `size-adjust`），首屏与单篇零外部字体 CDN 请求；真机截图核验中英混排标题（如 `AI`）与正文高对比衬线字形齐平锐利、中文引号与标点保持 `Noto Serif SC` 光学收紧。
- **「关于」弹层焕新与静默默读赏光**：打开「关于」弹层，确认旧圆环星轨与机械四角 L 标已清除、呈现亚麻暖炭画室光影与油画刮刀笔锋，且无二维码、主站原色 Logo、飞书笔记链接与双邮箱复制全数可用，桌面与 `390px` 移动端均零横向溢出；单篇静默滚动正文时 `silent-reading-sheen` 平滑移光，起播音频后立即收隐让位给实时声画舞台。
- **全量回归与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并逐帧审阅桌面与 `390px` 移动端真机截图。

## Agent 自检

- **分类**：Type-B；需同步更新 `Document/design-note.md`（不破坏既有 `catalog.json` / `transcript.json` 数据契约，字体清单 `manifest.json` 仅向后兼容新增可选 `editorialLatin` 字段）。
- **文档**：落地验证后同步更新 [design-note.md](../design-note.md)，待 Being 预览确认后再执行归档。
- **契约与打包**：零新增运行时 npm 依赖、零外部付费 API、零外部字体 CDN 请求；静态资产新增 `SourceCode/config/fonts/cormorant-garamond-latin-*-normal.woff2`（开源 SIL OFL 1.1），构建命令保持不变。

## 代码审查

- **单篇正文收折检索栏（`SpreadReaderPage.tsx`、`TranscriptView.tsx`）**：核对检索与朗读跟随默认收折至页签栏最右侧两枚极轻暗房图标，初始进入单篇页签线下方直接舒展呈现正文首句、零常驻输入框阻隔；支持点击图标或按 `/` 快捷键（仅正文态且已屏蔽输入框与全部弹层态穿透）展开检索抽屉并自动聚焦，输入关键词实时高亮并统计 `匹配 N 句`，按 `Esc` 收折、清空检索并精准归还焦点至触发按钮；切换篇章自动重置检索状态，朗读滚离时「回到当前句」与朗读跟随开关保持完整可用。无阻塞问题。
- **自托管高对比画册衬线拉丁体配对（`SourceCode/config/fonts/`、`font-optimize.mjs`、`vite.config.ts`、`index.css`、`quotePostcard.ts`）**：核对引入开源 SIL OFL `Cormorant Garamond` `500`/`600` 拉丁 WOFF2（各约 `23 KB`，有效 `wOF2` 文件头），经 `font-optimize.mjs` 内容哈希打包写入 `manifest.json` 的 `editorialLatin` 字段，并由 `vite.config.ts` 内联 `@font-face` 与首重 `<link rel="preload">`；`unicode-range: U+0020-007E, U+00C0-00FF` 严格避开中文全角引号、省略号与间隔号，`size-adjust: 114%` 与 `lnum` 等高数字特性使中英混排字面齐平锐利，全站零外部字体 CDN 请求。无阻塞问题。
- **「关于」画册扉页弹层焕新与单篇静默默读赏光收口（`AboutModal.tsx`、`VinylSleeveArt.tsx`、`CinemaEntrancePage.tsx`、`WorldsGalleryPage.tsx`、`SpreadReaderPage.tsx`）**：核对 `AboutModal` 已清除旧版冷蓝灰底板、机械四角 L 标与圆环星轨水印，切换为深暖墨炭 `#111013` 亚麻画布织纹、画室斜窗暖光洗墙、油画刮刀笔锋（`BrushStrokeRule` / `BrushStrokeBar`）及随三页当前油画 `coverPalette` 联动的色温微晕与手写落款注脚，完整保留零二维码、原色猫耳星球 Logo、飞书知识库链接、双邮箱直邮／复制与 `Esc` 归焦契约；`VinylSleeveArt` 内置 `SilentReadingSheen` 复用 `smoothReadProgress` 驱动零重渲染台灯掠射微光，音频起播即时让位、`prefers-reduced-motion` 下静谧定格。无阻塞问题。
- **文档同步与全量回归、视觉自检证据**：`Document/design-note.md` 已同步更新双语字体、关于弹层、收折检索与静默赏光说明；管线单测 `32/32`、`tsc --noEmit && vite build`、`git diff --check`、以及 Playwright Chrome 全量 `19/19` 端到端回归全部通过；已逐帧审阅桌面与 `390px` 移动端真机截图（含首轮发现并修复的 `390px` 移动端眉区换行孤点与邮箱省略细节），桌面与移动端排版均衡、零横向溢出，既有工作区改动（含待归档 `proposal-0025`）完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0026.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0026.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0026（单篇收折检索栏、自托管高对比衬线拉丁体配对与关于弹层／静默赏光收口）？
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
    note: 已归档到 Document\archive\proposal-0026-20261220-merged.md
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
    note: Being 明确指示更新关于弹层样式并继续落地 1（单篇收折检索栏）+ 2（自托管高对比衬线拉丁体配对）+ 3（关于弹层与静默赏光收口）
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
