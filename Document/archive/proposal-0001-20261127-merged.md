# Type-B 变更提案：proposal-0001 — 纯白斜光通透暗房、左侧电台铭牌、3D 声场粒子与静默切集

## 变更元信息

- **提案编号**：`proposal-0001`
- **地板分类**：`Type-B`（设计变更：触及已锁定的 `Document/design-note.md` 中的 MH-1、MH-2、MH-4、MH-5 及对应验收场景）
- **触发来源**：`S5` 本地验收期间 Being 的直觉与美学反馈（授权清理 4 个旧原型文件后立即转入 `S6`）
- **受影响文档**：[design-note.md](../design-note.md) 、[architecture.md](../architecture.md) 

---

## 变更动机与设计决策（锁定 Being 拍板组合：方案 1 + 方案 B + 特效 A）

为彻底消除初版暖金色调带来的俗气与传统后台页面的厚重容器束缚，本次变更将官网整体重构为**极简通透的「斜射白光 · 黑白暗房」声音空间**，核心涵盖以下 5 项联动调整：

### 1. 纯白斜光 · 黑白暗房配色与 LOGO 同源去金化（对应 MH-1 & MH-5，方案 1）

- **全站色板收敛**：彻底移除 `#D4AF6A`、`#E8A849`、`#FFCF70`、`#F0B95A` 等暖金/土黄配色，重构为纯白暗房高对比体系：
  - 极暗墨黑画布 `#07080B`、次级暗岩微面 `#0D0F14`、高对比主控按钮 `#F5F6F8`（配 `#07080B` 深黑字）
  - 温润银白阅读正文 `#C9CDD6`、标题纯白 `#F5F6F8`、弱化元信息 `#7E8594`、通透细银分隔线 `rgba(255, 255, 255, 0.08)`
- **LOGO 与示例封面同步**：
  - `BrandLogo.tsx` 保留星轨猫星球与方向 B 底部电磁波脉冲基线造型，整体色调改造为清冷纯白主体 `#F5F6F8` + 银白星轨 `#C4CBD8` + 冰白微光底部脉冲基线。
  - `SourceCode/web/public/favicon.svg` 保留 `B` 字母 + 底部脉冲基线造型，改为极暗底色 `#0B0D12` + 纯白 `B` 描边 `#F5F6F8` + 冰白脉冲基线 `#DCE3EE`。
  - `SourceCode/pipeline/generate-demo.mjs` 示例封面 SVG 同步改写为暗房纯白建筑斜光几何风。

### 2. 左上角斜射白光视角（替代顶部居中黄光锥）

- **视角与光学层次**：撤销顶部居中垂落的暖黄光锥，改为从右侧内容空间**左上角以约 `32°–38°` 斜向下倾泻的建筑级纯白聚光束（Diagonal White Spotlight）**。
- **合成实现**：独立 `pointer-events: none` 合成层，由左上角窄口点光源（`rgba(255, 255, 255, 0.13)` → `rgba(226, 232, 240, 0.045)` → `transparent`）自然洒向封面、单集主标题、声场粒子光幕与连续文稿焦点区域，四周自然退入墨黑；播放态光束轻微提亮，确保正文具备充足可读性与零交互遮挡。

### 3. 打破传统网页束缚的通透空间与左侧通栏电台铭牌（对应 MH-2，方案 B）

- **桌面端（`>= 1024px`）取消顶部横贯导航栏**：
  - 左侧暗夜侧栏（`320px–348px`）顶部设**独立放大的电台铭牌区（高约 `92px`，LOGO 图标放大至 `48px`，品牌字标放大至 `21px` `Being 声场` + `BEING SOUNDFIELD`）**；
  - 侧栏中段为极简通透的专栏切换（「全部 / 人机之间 / 技术之思」）与无厚边框文章列表；底部轻量驻留状态指示（`ON AIR` 纯白微呼吸点 / `STANDBY`）、「关于」与 `RSS` 入口。
  - 右侧播放台上方彻底清空传统顶栏与厚重圆角边框盒嵌套，以通透开放空间直接呈现：精致封面、放大的单集主标题（`24px–28px`）、无边框透明 3D 声场粒子光幕、悬浮精炼播放控件与实时对齐文稿。
- **手机竖屏（`< 1024px`）**：
  - 顶部仅保留超轻量半透明浮层 bar（左侧「节目单」抽屉触发器 + 放大精简 LOGO，右侧「关于 / RSS」），无厚重边框切割；点击「节目单」滑出左侧抽屉列表，向下直入斜射白光主播放台与连续文稿。

### 4. 切换单集不自动播放

- **状态机解耦**：在 `SourceCode/web/src/context/PlayerContext.tsx` 新增 `selectEpisode(episode: EpisodeItem)`：
  - 若当前已有单集在播放，立即调用 `audio.pause()`；
  - 切换到目标单集元数据、重置播放进度至 `0`、更新 `MediaSession` 与音频 `src` 预加载，**严禁调用 `audio.play()`**。
- **交互约束**：点击左侧文章列表或移动端抽屉里的单集卡片时，仅调用 `selectEpisode(ep)` 同步切换右侧封面/标题/播放台/文稿与 URL（`/episode/:slug`），并自动关闭移动端抽屉；仅当用户主动点击主播放按钮、按空格键或点击文稿句子时才开始发声播放。

### 5. 3D「声场粒子光幕」动效（对应 MH-4，特效 A）

- **组件升级**：新建无矩形边框的透明高 DPI Canvas 组件 `SourceCode/web/src/components/AcousticParticleField.tsx`，替代原有单薄的 `ElectromagneticWave.tsx` 细线示波器。
- **视觉呈现**：
  - 在斜射白光下渲染 `~200` 颗带 3D 透视景深（`z` 轴近大远小、近亮远柔、自然纵深排列）的纯白/银白微光粒子波面与细腻横向声场连线；
  - 实时消费 `PlayerContext` 的 Web Audio `AnalyserNode` 频谱与时域能量（保留静音采样检测与平滑拟真载波降级），让粒子波面随人声节奏产生立体呼吸起伏与光尘微漂；
  - 播放暂停后波形振幅平滑阻尼收敛为平静的暗房水平星尘线，收敛完毕即停止 `requestAnimationFrame` 空转；尊重 `prefers-reduced-motion` 显示静态星尘波面；下方配极简细线进度条实现拖动/点击定位。

---

## 受影响文件清单

- **设计文档**：`Document/design-note.md`、`Document/architecture.md`
- **前端样式与静态资源**：`SourceCode/web/index.html`、`SourceCode/web/public/favicon.svg`、`SourceCode/web/src/index.css`
- **前端组件与状态**：
  - `SourceCode/web/src/components/BrandLogo.tsx`
  - `SourceCode/web/src/components/Header.tsx`、`AboutModal.tsx`
  - `SourceCode/web/src/components/EpisodeListPanel.tsx`、`EpisodeDrawer.tsx`
  - `SourceCode/web/src/context/PlayerContext.tsx`
  - `SourceCode/web/src/components/AcousticParticleField.tsx`（替代引用 `ElectromagneticWave.tsx`）、`AudioControls.tsx`、`TranscriptView.tsx`
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`
- **示例生成**：`SourceCode/pipeline/generate-demo.mjs`（重绘纯白斜光风格示例封面 SVG）

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`（8/8 通过）
2. `node SourceCode/pipeline/generate-demo.mjs && node SourceCode/pipeline/sync-site.mjs`
3. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`
4. 启动本地 `vite preview --host 127.0.0.1 --port 24201` 探活核心静态与媒体端点返回 HTTP 200

---

## 代码审查

- **审查范围**：`BrandLogo.tsx`、`favicon.svg`、`index.css`、`index.html`、`Header.tsx`、`AboutModal.tsx`、`EpisodeListPanel.tsx`、`EpisodeDrawer.tsx`、`PlayerContext.tsx`、`AcousticParticleField.tsx`、`AudioControls.tsx`、`TranscriptView.tsx`、`RadioWorkspacePage.tsx`、`generate-demo.mjs`、`Document/design-note.md`、`Document/architecture.md`。
- **核查要点**：
  1. **去金与斜射白光（MH-1 & MH-5）**：全站活跃源代码与静态图标/示例封面已彻底移除土金/暖黄色码（`#D4AF6A` / `#E8A849` / `#FFCF70` / `#F0B95A`），改为 `#07080B` + `#F5F6F8` 黑白暗房体系；`.spotlight-source`、`.spotlight-beam-primary`、`.spotlight-beam-core` 均设 `pointer-events: none` 从左上角斜射照亮焦点。
  2. **通栏铭牌与通透空间（MH-2）**：桌面端取消传统顶栏，左栏设放大 48px 铭牌与底栏，右栏与文稿彻底去掉厚重圆角边框盒嵌套；手机竖屏顶栏保持轻量透明浮栏 + 抽屉切换。
  3. **切换单集不自动播放**：`PlayerContext.tsx` 导出 `selectEpisode()` 暂停原音频并静默加载目标元数据，列表点击与直链切集均不自动触发 `audio.play()`。
  4. **3D 声场粒子光幕（MH-4）**：`AcousticParticleField.tsx` 采用无框透明 Canvas 绘制 36×6 带透视景深的纯白粒子波面，接入 `AnalyserNode` 并保留静音降级、暂停停帧与 `prefers-reduced-motion` 兜底；旧 `ElectromagneticWave.tsx` 按不删文件红线保留未动。
  5. **回归证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 8/8 通过，`pnpm --dir SourceCode/web exec tsc --noEmit` 与 `pnpm --dir SourceCode/web run build` 0 错误通过。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0001.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0001.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0001.md）做决策（工具不代答）。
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
    note: 已归档到 Document\archive\proposal-0001-20261127-merged.md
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
    note: Being 批准 proposal-0001 并立即实施
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
