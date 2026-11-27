# Type-B 变更提案：proposal-0003 — 字体排印体系重构、关于精简与自由丁达尔光柱

## 变更元信息

- **提案编号**：`proposal-0003`
- **地板分类**：`Type-B`（设计变更：触及 `Document/design-note.md` MH-1 光学表现与交互、MH-2 排印与关于弹层、MH-4 光影粒子联动）
- **触发来源**：`S5` 本地体验后 Being 提出的审美与交互深化需求
- **受影响文档**：[design-note.md](../design-note.md) 、[architecture.md](../architecture.md) 

---

## 变更动机与设计决策（锁定 Being 确认方案）

彻底摆脱 Windows 默认微软雅黑在黑底白字下的生硬膨胀感，升级为温润与锐利兼具的三层排印体系；精简「关于」弹层结构；并撤除一切硬灯具实体与按钮，让光本身成为可在暗房自由巡游、跟手牵引、点击定格并显影空气浮尘的生命雕塑（同时保留右上弹簧拉绳的熄灯盲听彩蛋）。

### 1. 精简「关于」弹层（MH-2）

- 移除「两个固定专栏」跳转卡片区域及不再使用的 `columns`、`onSelectColumn` props；
- 仅保留精炼的个人定位与声音制作方式介绍（配合 `.font-editorial` 楷体排版）+ 底部「访问个人主站 being.net.ai」与「订阅 Podcast RSS」按钮。

### 2. 全站三层字体排印体系（字体 2）

- **WebFont 按需分片加载**（`index.html`）：接入 `Plus Jakarta Sans` + `Noto Sans SC`（轻字重 `300/400/500/600`）、`LXGW WenKai Screen`（霞鹜文楷屏幕版）与 `IBM Plex Mono`。
- **三层 CSS 变量体系**（`index.css`）：
  - `--font-sans`：现代轻黑体，用于 UI 标题、左侧节目单、按钮与控件；
  - `--font-editorial`：霞鹜文楷，专用于连续文稿正文（`17px / 2.08 行高 / 0.035em 字距`，段落间距 `space-y-6`）与「关于」简介；
  - `--font-mono`：`IBM Plex Mono`，用于期号、时长与电台铭牌副标。
- **字重降噪**：标题与列表条目采用更克制轻盈的 `font-medium` / `font-normal`，避免黑底白字视觉过重。

### 3. 无灯罩自由丁达尔光柱 + 穿光显影浮尘 + 保留弹簧拉绳（MH-1 & MH-4）

- **撤除左上角灯头实体**：移除任何实体灯具图标与控制按钮，光线从右栏左上方画外隐形天窗斜射入暗房。
- **全舞台 Canvas 丁达尔光柱 + 54 颗穿光显影浮尘**（`InteractiveSpotlight.tsx`）：
  - 多层柔焦空气光羽 + 3 缕轻微呼吸的空气透射光丝（Volumetric Shafts）+ 焦点光晕池；
  - 54 颗暗房空气微尘缓慢飘浮，在黑暗中几乎隐形，仅飘进或被光柱扫过时显影闪现，出光隐没；
  - 点击非交互空白处定格/解冻瞬间绽放一圈 `0.65s` 极细白光涟漪（零弹窗）。
- **三态无冲突控光**（严格放行所有交互元素与划词选中）：
  1. **默认态 · 温柔巡游**：未交互时按缓慢李萨如弧线（周期 26–34 秒）轻柔巡游。
  2. **随行态 · 慢阻尼跟光 / 拖曳牵光**：鼠标移动时低通惯性温柔跟随；按住空白处拖曳时快速牵引、光束微聚拢并自动解除旧定格；离开舞台且未定格时回到巡游。
  3. **定格态 · 点击空白处落光**：轻点空白处即稳稳定格不动，不影响后续读稿或点播放；再点空白处即解除定格。
- **零重渲染粒子联动**：通过 `beamFocusRef` 每帧共享归一化落点，驱动 `AcousticParticleField.tsx` 受光高光实时随光柱游走。
- **保留右上角物理弹簧拉绳**（标 `data-no-light-pin="true"` 防误触定格）：保留「咔哒」微响与开灯 / 熄灯盲听切换。

---

## 受影响文件清单

- **设计文档**：`Document/design-note.md`、`Document/architecture.md`
- **前端源码**：
  - `SourceCode/web/index.html`、`SourceCode/web/src/index.css`
  - `SourceCode/web/src/components/AboutModal.tsx`、`BrandLogo.tsx`、`EpisodeListPanel.tsx`
  - `SourceCode/web/src/components/InteractiveSpotlight.tsx`、`AcousticParticleField.tsx`、`AudioControls.tsx`、`TranscriptView.tsx`
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`（8/8 通过）
2. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`（0 报错）
3. 启动本地 `vite preview --host 127.0.0.1 --port 24201` 探活核心静态与媒体端点返回 HTTP 200

---

## 代码审查

- **审查范围**：`SourceCode/web/index.html`、`SourceCode/web/src/index.css`、`SourceCode/web/src/components/AboutModal.tsx`、`BrandLogo.tsx`、`EpisodeListPanel.tsx`、`InteractiveSpotlight.tsx`、`AcousticParticleField.tsx`、`AudioControls.tsx`、`TranscriptView.tsx`、`SourceCode/web/src/pages/RadioWorkspacePage.tsx`、`Document/design-note.md`、`Document/architecture.md`。
- **核查要点**：
  1. **字体 2 三层排印体系（MH-1 & MH-2）**：`index.html` 引入按需分片 `Plus Jakarta Sans` + `Noto Sans SC`、`LXGW WenKai Screen` 与 `IBM Plex Mono`；`index.css` 定义 `--font-sans`、`--font-editorial`、`--font-mono`，`TranscriptView.tsx` 正文切换 `.font-editorial text-[17px] leading-[2.08] tracking-[0.035em]` 并加宽段距至 `space-y-6`，标题与列表字重降噪。
  2. **精简「关于」弹层（MH-2）**：`AboutModal.tsx` 已删除专栏跳转卡片与对应未使用 props（`columns`、`onSelectColumn`），仅保留简介内容（`.font-editorial`）及主站/RSS 按钮。
  3. **自由丁达尔光柱 + 穿光浮尘 + 保留弹簧拉绳（MH-1 & MH-4）**：`InteractiveSpotlight.tsx` 移除左上灯罩图标，以全舞台 Canvas 渲染画外丁达尔空气光柱、3 缕呼吸光丝与 54 颗穿光显影微尘，支持温柔李萨如巡游 → 鼠标慢阻尼跟光/拖曳牵光 → 点击空白处涟漪定格（`isInteractiveTarget` 与划词检查严格放行交互与文本选择）；保留右上角 `data-no-light-pin="true"` 物理弹簧拉绳与 Web Audio「咔哒」微响；每帧通过 `beamFocusRef` 无重渲染联动 `AcousticParticleField.tsx`。
  4. **回归证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 8/8 通过，`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 0 报错通过，`vite preview` 7 端点全部 HTTP 200。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0003.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0003.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0003.md）做决策（工具不代答）。
    options:
      - id: pa-approve
        choice: 批准并立即实施
        status: pass
      - id: pa-revise
        choice: 需要修改提案
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 拒绝变更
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
    note: 已归档到 Document\archive\proposal-0003-20261127-merged.md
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
    status: pass
    choice: passed
    note: "[弱判定] 工程无 git，由 agent 自报；实际提交状态待人复核"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 确认三项方案并指示直接落地
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
