# Type-B 变更提案：proposal-0002 — 柔焦无棱角可调向白光束与物理拉绳盲听灯态

## 变更元信息

- **提案编号**：`proposal-0002`
- **地板分类**：`Type-B`（设计变更：深化 `Document/design-note.md` 中 MH-1 光学表现与交互、MH-4 盲听光影联动）
- **触发来源**：`S5` 本地验收期间 Being 的进一步交互共创（同步清理旧 `ElectromagneticWave.tsx`）
- **受影响文档**：[design-note.md](../design-note.md) 、[architecture.md](../architecture.md) 

---

## 变更动机与设计决策（锁定 Being 确认的推荐组合）

把静态的背景斜射白光升级为**「柔焦无棱角聚光 + 拖拽灯头自由调角 + 弹簧拉绳开关灯」**的真实深夜声学装置，在零按钮、零界面噪音的前提下赋予极简暗房跳脱的生命力。

### 1. 柔焦无棱角纯白光束（取代硬多边形裁切）

- **去硬边重构**：彻底废除 `index.css` 中基于 `clip-path: polygon(...)` 的硬斜边裁切（避免在暗背景上产生直线轮廓棱角与角度锁死）。
- **多层羽化光场**：新建独立光学组件 `SourceCode/web/src/components/InteractiveSpotlight.tsx`，基于极坐标/椭圆形径向渐变按平滑余弦函数连续衰减至 `0%`，叠合宽幅散射漫光与柔焦核心光束，近灯口明亮凝聚、向外自然化入墨黑，零几何棱角且严格保持 `pointer-events: none` 不阻断页面交互。

### 2. 无按钮拖拽灯头自由调角（方向 A）

- **极简灯头锚点**：在右侧声场舞台左上角光源起点渲染一盏极简线条几何灯头（细银白轮廓 + 柔白微光灯口，平时克制隐入暗夜，悬停时浮现可抓取提示与微小光标反馈）。
- **物理拨转与阻尼跟随**：通过 Pointer Events（`setPointerCapture`）支持鼠标与触控按住灯头平滑拨转光束照射角度（范围 `[12°, 76°]`），光束带一阶物理阻尼实时旋转跟随——听众可自由把光拨向单集封面、3D 粒子光幕或正在阅读的文字区，松手即稳定停留在选定角度（支持可选本地记住或默认 `36°`）。
- **联动粒子受光**：将实时光束角度传递至 `AcousticParticleField.tsx`，让 3D 粒子波面的微光高光分布随灯束照射方向自然偏转。

### 3. 物理弹簧拉绳「拉灯」与熄灯盲听两态（灯态 1）

- **灯头旁几何拉绳**：灯头侧面自然垂下一根 `1px` 极细银白细绳与小巧几何金属拉坠（桌面端自然下垂约 `92px`，移动端自适应收巧至 `68px`，避让标题与封面核心区）。
- **弹簧 + 摆锤物理手感**：
  - 鼠标或手指**向下拉拽**拉坠，绳长随手势真实拉伸并带弹簧张力回馈；拉过触发阈值（约 `32px`）瞬间触发灯态切换；松手后绳索与拉坠产生真实的**阻尼弹性回弹 + 左右轻摆**；
  - 兼顾轻点拉坠或键盘 `Enter` / `Space` 聚焦触发一次优雅的弹性回弹切换。
- **Web Audio 机械微响**：开关切换瞬间通过 Web Audio API 程序化合成约 `18ms` 极轻脆的老式台灯「咔哒」微响（纯前端即时合成，零外部音频文件；浏览器策略受限或静音时优雅降级不报错）。
- **开灯 / 熄灯盲听两态切换**：
  - **开灯态（默认）**：柔焦可调向白光照亮封面、标题、粒子光幕与通透文稿，适合读播并行；
  - **熄灯盲听态**：拉绳熄灯后白光柔和隐灭，右侧沉入极致纯粹的深夜暗房——封面、标题、摘要、常规段落与非活跃控件柔和淡暗退入夜色（鼠标悬停播放控制或文稿区时柔和浮现以便随时操作，不失控），仅留 **3D 声场粒子星尘**在漆黑中随声音独自起伏闪烁，以及**当前播放句**以温润纯白微光轻盈浮现。再拉一下，白光柔和点亮恢复阅读态。
- **无障碍兜底**：系统开启 `prefers-reduced-motion` 时跳过弹簧摆动动画，切换直接平滑过渡。

---

## 受影响文件清单

- **设计文档**：`Document/design-note.md`、`Document/architecture.md`
- **前端源码**：
  - `SourceCode/web/src/index.css`（清理旧 `spotlight-*` 硬多边形样式，补充柔焦与盲听过渡样式）
  - `SourceCode/web/src/components/InteractiveSpotlight.tsx`（新增：柔焦无棱角光场 + 可拖拽灯头 + 物理弹簧拉绳 + 合成机械声）
  - `SourceCode/web/src/components/AcousticParticleField.tsx`（接收 `beamAngleDeg` 联动粒子受光高光，熄灯盲听态下微增暗夜星尘通透度）
  - `SourceCode/web/src/components/AudioControls.tsx`（透传 `beamAngleDeg`、`lampOn`，适配盲听淡暗与悬停复明）
  - `SourceCode/web/src/components/TranscriptView.tsx`（新增 `lampOn` 盲听态：未播放句子柔和淡暗，当前播放句保持纯白微光聚焦）
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`（挂载 `InteractiveSpotlight`，串联 `lampOn` 与 `beamAngleDeg` 状态）

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`（8/8 通过）
2. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`（0 报错）
3. 启动本地 `vite preview --host 127.0.0.1 --port 24201` 探活核心静态与媒体端点返回 HTTP 200

---

## 代码审查

- **审查范围**：`SourceCode/web/src/index.css`、`SourceCode/web/src/components/InteractiveSpotlight.tsx`、`SourceCode/web/src/components/AcousticParticleField.tsx`、`SourceCode/web/src/components/AudioControls.tsx`、`SourceCode/web/src/components/TranscriptView.tsx`、`SourceCode/web/src/pages/RadioWorkspacePage.tsx`、`Document/design-note.md`、`Document/architecture.md`。
- **核查要点**：
  1. **柔焦无棱角光场（MH-1）**：已删除 `index.css` 中基于 `clip-path: polygon(...)` 的硬多边形光束样式，`InteractiveSpotlight.tsx` 改用 3 层椭圆形平滑径向渐变为柔焦白光场，全程 `pointer-events: none` 不阻断交互。
  2. **无按钮拖拽调角（方向 A）**：左上角几何灯头采用 `setPointerCapture` 绑定指针拖拽事件并按 `Math.atan2` 限制在 `[12°, 76°]`，一阶阻尼旋转收敛即停帧，同步传递 `beamAngleDeg` 驱动 `AcousticParticleField.tsx` 调整粒子受光高光重心；同时兼容键盘方向键 `role="slider"` 无障碍控制。
  3. **弹簧拉绳「拉灯」与盲听两态（灯态 1）**：右上角物理拉绳采用二阶弹簧 + 摆锤回归，越过 `30px` 阈值或轻点/键盘切换灯态并由 Web Audio 合成约 `18ms` 机械「咔哒」微响；熄灯盲听态下非焦点控件与未播放文稿柔和淡暗（悬停/聚焦复明），仅留 3D 声场粒子星尘与当前播放句微光浮现。
  4. **回归证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 8/8 通过，`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 0 错误通过，`vite preview` 7 项端点全部 HTTP 200。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0002.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0002.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0002.md）做决策（工具不代答）。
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
    note: 已归档到 Document\archive\proposal-0002-20261127-merged.md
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
    note: Being 批准 proposal-0002 并立即实施
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
