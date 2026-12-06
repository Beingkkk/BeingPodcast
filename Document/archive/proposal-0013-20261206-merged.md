# proposal-0013 深夜书房声场动效升级（黄金 3 件套）

## 变更范围

Type-B。触及 [design-note.md](../design-note.md) 中 MH-1（空间光影与浮尘）、MH-4（3D 声场粒子光幕与盲听表现）及 VS-1 / VS-5 验收标准。本次升级完全基于现有双 Canvas 2D 与 React / CSS 能力实现，零新增第三方依赖，不改动业务数据契约，并完整保留暂停停帧与 `prefers-reduced-motion` 静态降级。

- **套件一：波峰逸散流动粒子与朗读 / 音乐粒子变形转场**（`SourceCode/web/src/components/AcousticParticleField.tsx`）：
  - **波峰逸散流动粒子**：维护轻量对象池（上限 36 颗），播放时在朗读波峰或音乐频谱高能量点按概率与节流挣脱生成微粒（半径 `0.6–1.4px`，寿命 `2.2–4.2s`），沿轻量 2D 解析卷曲场缓慢向上漂散并淡出，受 `beamFocusRef` 光束高光调制；暂停后停止新生成，并在存量微粒消散后停止 `rAF` 空转。
  - **朗读 / 音乐粒子变形转场**：新增 `modeMixRef`（`0` 代表朗读，`1` 代表音乐，约 `0.6s` 平滑阻尼插值），在切换「朗读 / 同情绪音乐」时执行几何收缩 / 舒展与交叉融合过渡，并伴随少量过渡微粒打散重组，彻底消除模式瞬切；暂停态切换模式也会短暂驱动 `rAF` 完成过渡后再停帧。
- **套件二：偶发随机微事件**（`SourceCode/web/src/components/InteractiveSpotlight.tsx`）：
  - **瞬态声波扩散环**：复用现有 Web Audio `AnalyserNode` 做短 / 长双时间常数包络比对，监测人声重音或鼓点落拍瞬态峰值（带 `3.2–5.5s` 随机冷却），自右侧声学圆心 `(geoX, geoY)` 释放极淡细线声波环（初透明度 `<= 0.09`、线宽 `0.8px`，对左侧文稿区保持同等水平渐隐保护，绝不压字）。
  - **偶发深夜微风扰动**：每 `20–40s` 随机触发一阵持续 `2.4–4.2s` 的柔和定向轻风（正弦包络起落），叠加到现有 `54` 颗穿光浮尘速度场上，短暂同步斜飘后恢复自由缓漂。
  - **穿光浮尘偶发折光**：每 `12–25s` 从当前穿光浮尘（`visibility > 0.35`）中随机挑选 `1–2` 颗，赋予持续 `0.55–0.8s` 的微弱十字微芒闪烁与轻微滑行。
- **套件三：熄灯盲听星尘慢流、封面底座微光与进度条针尖呼吸**（`InteractiveSpotlight.tsx`、`RadioWorkspacePage.tsx`、`AudioControls.tsx`、`index.css`）：
  - **熄灯盲听专属星尘慢流**：拉绳熄灯后（`1 - lampAlpha > 0.02`），在主舞台 Canvas 底层渲染约 `42` 颗低密度缓慢卷曲流动星尘与极淡流丝，微微融入当集封面低饱和主 / 次色（最高透明度 `0.18`）并随音频能量微弱呼吸；开灯时平滑淡出，在 `prefers-reduced-motion` 下呈现极淡静态星尘且不空转。
  - **封面底座微光与受光边缘**：在 `SourceCode/web/src/pages/RadioWorkspacePage.tsx` 复用 `extractCoverPalette` 为封面缩略图底层提供极克制的封面主色漫射底座与细微受光边（播放时微弱呼吸，不改变封面尺寸与手机端紧凑布局）。
  - **进度条尖端针尖微光**：在 `SourceCode/web/src/components/AudioControls.tsx` 进度条末端于播放态常驻极小暖白呼吸微光点，悬停时平滑过渡至现有滑块圆点，保持手机端播放器高度 `<= 100px` 与单行紧凑约束。

## 验收方式

- 开灯播放朗读时，波峰可见稀疏微粒缓慢向上漂散；切换「朗读 / 同情绪音乐」时呈现约 `0.6s` 平滑重组过渡，无生硬闪切。
- 播放过程中可偶发观察到右侧极淡声波扩散环（不压左侧文字）、浮尘阵风轻飘与穿光折光微芒。
- 拉绳熄灯进入盲听态后，暗夜背景浮现极慢星尘流场并随封面主色微染；开灯平滑退去。
- 封面底座与进度条尖端呈现克制呼吸微光；开启 `prefers-reduced-motion` 后所有新增动效正确降级为静态构图且零 `rAF` 空转。
- 新增独立 Playwright 测试 `SourceCode/web/e2e/stage-effects.spec.ts`（不改动工作区已有未提交的 `player-mobile.spec.ts`），并与全量 E2E、管线单测、`tsc --noEmit`、`vite build` 及桌面 / 盲听 / 音乐三态截图视觉自检全部通过。

## Agent 自检

- 分类：Type-B；涉及已锁定设计 `Document/design-note.md` 中 MH-1 / MH-4 动效规范与 VS-1 / VS-5 验收标准。
- 文档：批准实施后同步更新 `Document/design-note.md`，归档时同步更新 `Document/archive/INDEX.md`。
- 契约：零新增依赖，不改变音频 / 字幕 / 目录数据契约，不触碰工作区既有未提交文件。
- 打包：不改变构建命令与 Cloudflare Pages 产物形态。

## 代码审查

- `SourceCode/web/src/components/AcousticParticleField.tsx`：预分配 `MAX_EMBERS = 36` 对象池无每帧 GC；`dt` 严格钳制在 `0.008–0.05s` 且停帧时将 `lastTimeRef` 归零；`modeMixRef` 平滑插值与朗读 / 音乐几何权重同步控制透明度与缩放；暂停态切模式可短暂驱动 `rAF` 完成约 `0.6s` 变形后再停帧，`prefers-reduced-motion` 下直接静态渲染。
- `SourceCode/web/src/components/InteractiveSpotlight.tsx`：所有新增动效（瞬态声波扩散环、偶发微风扰动、穿光折光微芒、熄灯盲听 `42` 颗慢流星尘）均合并至既有单一舞台 Canvas，零额外 Canvas 或 `rAF` 泄露；声波环沿用左侧水平渐隐遮罩不压字；卸载时完整清理 `rAF` 与 `lastFrameMsRef`。
- `SourceCode/web/src/pages/RadioWorkspacePage.tsx`、`AudioControls.tsx` 与 `index.css`：复用 `extractCoverPalette` 缓存且带 `cancelled` 卸载保护；封面底座与进度条针尖微光未改变桌面 / 手机布局尺寸与高度（手机端 `playerBox <= 100px` 与单行 6 按钮均通过 E2E 校验）；工作区既有未提交文件均未被触碰。
- 验证结果：`tsc --noEmit`、`vite build`、`pipeline.test.mjs`（23/23）与 Playwright Chrome E2E（5/5）全部通过，桌面开灯朗读、同情绪音乐与熄灯盲听三态截图均已读取自检。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0013.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0013.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否按本提案（proposal-0013）实施「黄金 3 件套」深夜书房前端动效升级？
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
    note: 已归档到 Document\archive\proposal-0013-20261206-merged.md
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
    note: Being 批准 proposal-0013 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
