# Type-B 变更提案：proposal-0006 -- 深夜书房声场空间背景升级（封面环境光晕、声学几何微结构与声场微呼吸）

## 变更元信息

- **提案编号**：`proposal-0006`
- **地板分类**：`Type-B`（设计变更：触及 [design-note.md](../design-note.md) MH-1 色彩体系、空间背景与光影交互基线）
- **触发来源**：Being 提出优化纯黑背景单调感，并确认 3 项方向（封面极淡环境色光晕 + 极淡声学几何微结构 + 深夜书房感 + 跟随声场极轻微呼吸）
- **受影响文档**：[design-note.md](../design-note.md)

---

## 变更动机与设计决策（4 层空间背景架构）

围绕「极简阅读 + 声场呼吸 + 深夜书房感」，在不增加冗余元素、不破坏正文阅读对比度与拉绳盲听仪式感的前提下，将原本接近死黑平涂的 `#07080B` 背景升级为兼顾「每期一境」温度与声学仪器质感的多层空间暗房。

### 1. 深夜书房炭墨底色与胶片黑纸微粒（告别纯黑平涂）

- **空间纵深底色体系**（`SourceCode/web/src/index.css`）：
  - 将开灯主画布 `--bg-darkroom` 从冷死黑 `#07080B` 抬升半档为带极微暖意的深夜书房炭灰 `#111010`，并在主舞台叠加柔和径向空间纵深渐变（中上方 `#191716` → 中段 `#111010` → 四周暗角 `#0A090A`）。
  - 左侧通栏 `--bg-rail` 调整为 `#141313`，搭配微暖细边线 `rgba(255, 250, 242, 0.07)`；熄灯盲听 `--bg-blind` 保留极致深黑 `#050506`，显著拉开「开灯深夜书房 vs 熄灯暗房」的仪式反差。
- **极克制暖白纸感字色校准**：
  - 调整 `--ink-primary: #F5F3EF`、`--ink-body: #CCCAC6`、`--ink-muted: #84817D`，温和契合深夜书房纸感与人声陪伴温度，严格避免退回土金/暖黄。
  - 同步统一 `RadioWorkspacePage.tsx`、`Header.tsx`、`EpisodeDrawer.tsx`、`AboutModal.tsx`、`TranscriptView.tsx`、`AudioControls.tsx` 的容器底色与边框细节。
- **哑光胶片微粒纹理层**：
  - 新增纯 CSS/SVG 静态微粒纹理类 `.study-grain`（SVG `feTurbulence`，`opacity: 0.032`，`mix-blend-mode: overlay`，`pointer-events: none`），消除纯色与径向渐变色带，赋予哑光黑纸与吸音墙面触感。

### 2. 随每期封面联动的极淡环境色光晕（Cover Ambient Aura）

- **零依赖封面取色工具**（新增 `SourceCode/web/src/lib/coverPalette.ts`）：
  - 通过 `24×24` 离屏 Canvas 采样当前单集封面，剔除极暗与过曝像素并提取 `primary` / `secondary` 氛围色。
  - 执行严格的深夜书房 HSL 安全钳制（饱和度 `12%--34%`、明度 `44%--62%`），防止高饱和封面刺眼或极暗封面失效。
  - 当单集无封面、为纯灰图或图片加载失败时，平滑回落至中性暖石板光色（`[188, 180, 168]` / `[140, 146, 158]`），并按封面 URL 缓存提取结果。
- **单 Canvas 合并漫射渲染**（`SourceCode/web/src/components/InteractiveSpotlight.tsx`）：
  - 直接合并进现有单一全舞台 Canvas，零额外 `requestAnimationFrame` 循环开销。
  - 主光晕位于右上方偏中（基础透明度 `0.13--0.16`），次光晕位于中下方偏右深处（基础透明度 `0.07--0.09`），以 `screen` 柔焦漫射并做极慢周期漂移。
  - 切换单集时对主/次 RGB 做约 `1.2s` 平滑插值过渡；拉绳熄灯时随 `lampAlpha` 平滑淡出。

### 3. 极淡声学几何微结构（Acoustic Geometry Micro-Structure）

- **隐形声场圆心与同心几何**（`SourceCode/web/src/components/InteractiveSpotlight.tsx`）：
  - 在同一主舞台 Canvas 中，以舞台右侧偏上（`x ≈ 0.74 * width`，`y ≈ 0.25 * height`）为隐形声场圆心绘制 `6` 道大尺度极细同心声学弧线（`0.75px`）与 `3` 条稀疏微刻度径向线。
- **阅读区零干扰保护与受光微雕呼应**：
  - 最高透明度严格控制在 `0.045--0.065`（融合暖银白与微弱封面色调），叠加左侧正文阅读区软遮罩与四周渐隐，确保微结构只在留白区隐约显现、绝不压字。
  - 当自由丁达尔光柱扫过弧线区域时，受光局部产生极细微浮雕增亮呼应；熄灯盲听态随 `lampAlpha` 平滑隐没。

### 4. 声场驱动的极轻微呼吸（Audio-Reactive Subtle Breathing）与丁达尔斜光协同

- **实时声场能量接入**（`RadioWorkspacePage.tsx` → `InteractiveSpotlight.tsx`）：
  - `RadioWorkspacePage.tsx` 将 `usePlayer()` 的 `analyserRef` 与 `activeEpisode?.coverUrl` 传入 `InteractiveSpotlight.tsx`。
  - 复用现有 Web Audio `AnalyserNode` 实时读取低频/整体 RMS 能量，施加强阻尼平滑（平滑系数 `0.045`）；静默或未初始化时平滑回落为极慢有机呼吸，暂停时阻尼收敛回静息态。
- **极克制呼吸幅度与光束调校**：
  - 封面环境光晕：半径微扩 `0%--7%`，透明度微浮 `+0--+0.032`。
  - 声学同心弧线：半径微扩 `0--5px`，透明度微浮 `+0--+0.018`。
  - 丁达尔天窗光柱：色温微调为微暖柔白，并适度增强约 `20%` 层次可见度（中心 `0.095--0.135`），与 54 颗穿光微尘形成统一呼吸；完整支持 `prefers-reduced-motion`（静态优雅构图，零循环空转）。

---

## 受影响文件清单

- **设计文档**：
  - [design-note.md](../design-note.md)
- **样式与工具**：
  - `SourceCode/web/src/index.css`
  - `SourceCode/web/src/lib/coverPalette.ts`（新增）
- **前端页面与组件**：
  - `SourceCode/web/src/components/InteractiveSpotlight.tsx`
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`
  - `SourceCode/web/src/components/Header.tsx`
  - `SourceCode/web/src/components/EpisodeDrawer.tsx`
  - `SourceCode/web/src/components/AboutModal.tsx`
  - `SourceCode/web/src/components/TranscriptView.tsx`
  - `SourceCode/web/src/components/AudioControls.tsx`

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`
2. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`
3. 本地预览核查开灯深夜书房层次、封面环境光晕随集提取、声学几何微结构不压字、播放微呼吸与拉绳熄灯盲听反差。

## 代码审查

- `SourceCode/web/src/lib/coverPalette.ts`：`crossOrigin = 'anonymous'` 先于 `src` 赋值、`getImageData` `try/catch` 跨域容错、过暗/过曝与低饱和灰度回落 `DEFAULT_STUDY_PALETTE`、按 URL 缓存及安全 HSL 钳制均完整无隐患。
- `SourceCode/web/src/components/InteractiveSpotlight.tsx`：封面光晕、声学几何微结构与丁达尔光柱合并至单一全舞台 Canvas，无多余 `requestAnimationFrame` 泄露；`analyserRef` 与 `coverUrl` 异步取色带 `cancelled` 卸载保护；左侧阅读区施加水平软渐变遮罩不压字；完整支持 `prefers-reduced-motion` 单帧静态重绘且无空转。
- 样式与组件同步：`index.css`、主舞台 `700ms` 开/熄灯底色平滑过渡、全站组件暖炭底色/微暖边线与 `Document/design-note.md` 对齐一致；`pipeline.test.mjs` `16/16` 与 `tsc --noEmit && vite build` 全绿。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0006.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0006.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0006.md）做决策（工具不代答）。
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
    note: 已归档到 Document\archive\proposal-0006-20261129-merged.md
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
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0006 并立即实施
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
