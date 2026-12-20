# proposal-0025 黑胶唱片「翻面看 SIDE B」收藏压片档案彩蛋

## 变更范围

Type-B（不改动三页版式骨架与常态首屏留白，新增收藏级 3D 黑胶「翻面看 SIDE B」压片档案彩蛋）。

1. **新增懒加载暗房 3D 黑胶翻面弹层（`SourceCode/web/src/components/VinylSideBModal.tsx`）**：
   - 仅在用户主动触发时按需懒加载，零首屏包体与常驻 DOM 噪声，打开与关闭全程绝不打断正在播放的原声曲或朗读音频；
   - 中央承托收藏级 3D 双面黑胶唱片（`perspective: 1400px`、`transformStyle: preserve-3d`、`backfaceVisibility: hidden`）：
     - **SIDE A**：复用同源 `CraftVinylDisc`（播歌态继续保持真实物理惯性旋转与双蝶翼顶光），入场短暂停顿后伴随加权弹簧立体翻面（`rotateY: 0° → 180°`）展露 SIDE B；桌面端支持随指针轻幅 3D 倾角与丝绒反光扫过，点击盘面或底部微胶囊可随时自由 `SIDE A ↔ SIDE B` 翻面；`prefers-reduced-motion` 下以静态即时切换无旋转降级；
     - **SIDE B（激光蚀刻黑曜石收藏压片档案）**：纯黑曜石雾面漆盘配香槟金外缘倒角亮边、微音槽静音带与上下对称弧形压片铭文（顶部 `SIDE B · ARCHIVE PRESSING · NO.XX`，底部 `PRESSED IN BEING'S SMALL WORLD · YYYY`）；围绕中央金属拉丝主轴孔上下分庭排布，零元素遮挡主轴孔 -- 上半盘呈现编号、精确至分的落稿时间、乐曲 BPM（从 `styleTags` 自动解析）与思源宋体原声歌名／篇名；中轴左右分列 `VOICE` 朗读时长与 `TRACK` 原声时长；下半盘蚀刻当篇代表歌词诗句、从当集油画封面实采的 5 抹油画颜料微珠（复用 `extractCoverPigmentSwatches`，悬停或点击即可查看色名并复制 `#HEX`）及 `BEING_SIGNATURE_STROKES` 手写矢量压印落款；
   - 底部仅置极克制的翻面微胶囊与当篇原声播放／暂停微胶囊，支持 `Esc` 或点击遮罩关闭，关闭时精准归还焦点且屏蔽背景快捷键误触发；`320px / 390px` 移动端自适配盘面尺寸且零横向溢出。
2. **零常驻噪声的多点克制触发入口（`ArtworkLightbox.tsx`、`CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`）**：
   - **严守黑胶直点播／停契约**：首页 `cinema-vinyl-trigger` 与单篇 `sleeve-vinyl-trigger` 单击黑胶本体仍 100% 保持落针播放／暂停，绝不改变既有行为；
   - **入口一 · 原画灯箱显性微胶囊（`ArtworkLightbox.tsx`）**：在首页 `/` 与单篇 `/episode/:slug` 的原画灯箱行动行新增克制微胶囊「翻看 SIDE B」（`data-testid="open-vinyl-side-b-btn"`），点击后无缝从灯箱切入当篇黑胶 3D 翻面档案；
   - **入口二 · 既有题眉 `原声《歌名》` 隐秘可点铭文**：首页 `/`（`data-testid="cinema-side-b-trigger"`）与单篇 `/episode/:slug`（`data-testid="spread-vinyl-side-b-btn"`）既有的暖金 `原声《歌名》` 铭文升级为不增 `1px` 视觉噪点的微交互入口，悬停显露细腻虚线下划线与提示，轻点即可直接抽出黑胶翻看 SIDE B；同时在开启 Side B 弹层时保护两页的键盘快捷键（`ArrowLeft` / `ArrowRight` / `Space` / `L`）不穿透触发。

---

## 验收方式

- **从原画灯箱直入 SIDE B**：在首页 `/` 打开原画灯箱并点击「翻看 SIDE B」，弹出 `vinyl-side-b-modal` 并翻至 `data-vinyl-face="B"`，完整呈现 `SIDE B` 弧形压片铭文、`PRESSED IN BEING'S SMALL WORLD`、歌名／篇名、5 枚实采油画颜料微珠及矢量 `Being` 压印；点击翻面按钮可在 `B → A → B` 之间顺畅切换；
- **音乐不断流与隐秘入口**：播放原声曲期间打开 `VinylSideBModal`、翻面至 `SIDE A` 与 `SIDE B` 及按 `Esc` 关闭，音频全程不断流；在首页 `/` 与单篇 `/episode/:slug` 点击题眉 `原声《歌名》` 均可直接唤起 SIDE B 弹层；
- **无障碍与多端零溢出**：桌面 `1440×900` 保持 `100dvh` 零滚动边界，首屏静默态仍零音频与零多余分包预拉取；`390×844` 移动端打开 SIDE B 弹层盘面舒展且零横向溢出；`prefers-reduced-motion` 下零 3D 翻转动画且功能完整；
- **全量回归与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并逐帧审阅桌面与移动端真机截图。

## Agent 自检

- **分类**：Type-B；需同步更新 `Document/design-note.md`（不改变后端管线与 `catalog.json` / `transcript.json` 数据契约）。
- **文档**：落地验证后同步更新 [design-note.md](../design-note.md)，待 Being 验收确认后再执行归档。
- **契约与打包**：零新增 npm 依赖、零新增构建命令、零外部付费 API，按需 `React.lazy` 独立分包挂载，不影响首屏加载与静默基线。

## 代码审查

- **收藏级 3D 黑胶翻面弹层（`VinylSideBModal.tsx`）**：核对按需 `React.lazy` 独立分包（`6.97 kB` gzip）零增加首屏包体与初始请求；打开与关闭全程不触发音频重置或中断；`useEffect` 拆分隔离了 `episode.slug` 翻面重置与 `coverUrl/palette` 颜料采样，避免色盘引用刷新误翻盘面；3D 翻面容器分层施加外层手握微倾与内层 `rotateY(0° ↔ 180°)` 加权弹簧，并在内面独立容器启用 `container-type: inline-size`（不破坏 `preserve-3d`）；围绕中央金属拉丝主轴孔采用上下分庭与中轴左右对称排布，零元素遮挡主轴孔，上下弧形 SVG `<textPath>` 铭文正向立读对称居中；5 枚油画颜料微珠独立拦截点击用于复制 HEX 不误触发翻面；支持盘面点击、`F` 键翻面、`Esc` 捕获关闭并还原焦点，`prefers-reduced-motion` 下静默切换无 3D 旋转。无阻塞问题。
- **零常驻噪声多入口接入与快捷键隔离（`ArtworkLightbox.tsx`、`CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`）**：核对首页 `cinema-vinyl-trigger` 与单篇 `sleeve-vinyl-trigger` 直点黑胶播／停契约 100% 保持不变；仅在 `ArtworkLightbox` 行动行新增克制微胶囊「翻看 SIDE B」，并将首页与单篇既有题眉暖金 `原声《歌名》` 铭文升级为不增 `1px` 视觉噪点的可点入口；开启 Side B 弹层期间全面屏蔽首页方向键／滚轮／触屏滑动／空白画布彩蛋与单篇页 `Space` / `L` / 方向键快捷键穿透，切换单篇路由自动收起弹层。无阻塞问题。
- **文档同步与全量回归、视觉自检证据**：`Document/design-note.md` 已同步登记 `VinylSideBModal.tsx` 彩蛋与模块说明；`node --test SourceCode/pipeline/test/pipeline.test.mjs` `32/32` 通过；`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build`）通过；`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome `18/18`）全绿；`git diff --check` 无空白缺陷；已逐帧审阅真机截图（`desktop-vinyl-side-b.png`、`desktop-vinyl-side-a.png`、`mobile-390-vinyl-side-b.png`、灯箱行动行与首页零偏移对照图），桌面与 `390px` 移动端排版平衡、零溢出，既有工作区未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0025.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0025.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0025（黑胶唱片「翻面看 SIDE B」收藏压片档案彩蛋）？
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
    note: 已归档到 Document\archive\proposal-0025-20261220-merged.md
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
    note: Being 选择落地黑胶翻面 SIDE B 收藏压片档案彩蛋
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
