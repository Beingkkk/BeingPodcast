# Type-B 变更提案：proposal-0005 -- 同情绪配套音乐双声道播放与歌词舞台交互

## 变更元信息

- **提案编号**：`proposal-0005`
- **地板分类**：`Type-B`（设计变更：触及 [design-note.md](../design-note.md) 前端播放交互与 [architecture.md](../architecture.md) `themeSong` 可选音频契约）
- **触发来源**：S6 变更 2 -- 为单集新增「同情绪音乐」独立播放与切回交互
- **受影响文档**：[design-note.md](../design-note.md) 、[architecture.md](../architecture.md)

---

## 变更动机与设计决策（对齐 Being 已确认 4 项表现方案）

围绕「纯白斜光 · 黑白暗房」通透一页式播客空间，在不增加冗余入口、不打破静默切集与 3D 粒子光幕一体感的前提下，将同一单集的「文章朗读」与「同情绪音乐」统一为双声道切换体验：

### 1. 主控条内双态声道切换钮（方案 1A）

- **声道切换入口**（`SourceCode/web/src/components/AudioControls.tsx`）：在主控条中紧邻播放控制组放置轻量银白描边切换按钮（使用 Phosphor `MusicNotes` 图标）：
  - 口播态显示 `同情绪音乐`（桌面端及宽屏附带截断歌名，例如 `同情绪音乐 · 乐观那一步`，手机窄屏自适应简写为 `同情绪音乐`）。
  - 切入音乐态后，入口切换为暗房双态分段胶囊 `[ 朗读 | 音乐 ]`，支持一键随时切回朗读。
- **倍速与单曲循环适配**：
  - 音乐态自动隐藏 `0.8x--2x` 倍速选择器（音乐声道恒定 `1x` 原速播放），并在原位置替换为轻量的单曲循环按钮（`Repeat` 图标）；切回朗读态时自动恢复用户原先设定的倍速。

### 2. 歌词为主 + 可切原文与氛围联动（方案 2）

- **歌词舞台视图**（新增 `SourceCode/web/src/components/LyricsView.tsx`）：
  - 切到音乐态后，下方舞台默认切换为歌词视图，沿用 `LXGW WenKai Screen`（霞鹜文楷屏幕版）与暗房银白高对比排版。
  - 将 `[Verse 1]`、`[Pre-Chorus]`、`[Chorus]`、`[Bridge]`、`[Outro]` 等结构标签弱化为极细 `IBM Plex Mono` 银灰小节眉标，保留通透呼吸感。
- **歌词 / 原文轻量切换**：
  - 音乐态下，在下方舞台右上角保留轻量 `歌词 / 原文` 切换，允许用户在听歌时选择继续看原文。
  - 处于音乐态且查看原文时，关闭口播自动跟随滚动与逐词高亮；若用户在原文中点击任意句子，则自动切回朗读态并从该句起播。
- **声场氛围联动**：
  - 扩展 `SourceCode/web/src/components/AcousticParticleField.tsx`，增加 `mode?: 'narration' | 'music'` 属性；音乐态维持纯白/银白暗房配色，以略舒展的频谱波面律动响应音乐播放。
  - 左侧栏底部状态指示（`SourceCode/web/src/pages/RadioWorkspacePage.tsx`）在音乐声道播放时显示 `ON AIR · MUSIC`。

### 3. 双轨独立记忆进度与静默切集（方案 3）

- **双声道状态管理**（`SourceCode/web/src/context/PlayerContext.tsx`）：
  - 引入 `TrackMode = 'narration' | 'music'`，按单集 `slug` 独立记忆 `{ narration, music }` 两条轨道的播放进度（秒），并暴露 `trackMode`、`isMusicLoop`、`switchTrackMode` 与 `toggleMusicLoop`。
  - **切轨行为**：从朗读切入音乐时自动保存当前朗读进度并恢复该集音乐轨进度（主动点击「同情绪音乐」且本地音乐音频可用时直接开播）；切回朗读时保存音乐进度、恢复朗读进度与倍速，并沿用切回前的播放/暂停状态。
  - **静默切集不变**：切换至其他单集时，严格遵循 MH-2 规范回到默认 `narration` 朗读态、归零对应展示状态并暂停原声，绝不自动播放。

### 4. 无音频时的原生暗房提示（方案 4，无 Suno 外链回退）

- **有本地音频时**：当单集存在 `dist/theme-song.mp3`（`themeSong.audioUrl` 非空）时，站内原生播放并实时接入 Web Audio 分析链驱动粒子光幕。
- **无本地音频时（严禁展示 Suno 外部链接回退）**：无论单集仅包含 `theme-song.json` 歌词元数据，还是完全没有配套音乐文件，前端**绝不展示「前往 Suno 收听原曲」等外部跳转提示**。切入音乐态后，控制台音频按钮静默置灰并展示克制的暗房提示 `这个节目暂没有音乐表达`；下方舞台若有歌词则正常展示歌词并保留 `歌词 / 原文` 切换，若无歌词则居中展示 `这个节目暂没有音乐表达` 与 `切回朗读` 入口。
- **管线与类型微调**：
  - `SourceCode/pipeline/mix-episode.mjs`：调整 `findAssetThemeSong()` 与写入逻辑，使仅有 `assets/theme-song.json`（无 `.mp3/.m4a/.wav` 音频文件）时同样同步 `ep.themeSong` 元数据，并在缺失音频文件时清理失效的 `files.themeSong` 字段。
  - `SourceCode/pipeline/sync-site.mjs`：`buildCatalogEpisode()` 当 `dist/<themeSong>` 存在时照常透出完整 `audioUrl` 与 `audioBytes`；当仅有 `ep.themeSong` 元数据而无本地音频文件时，透出 `audioUrl: ""` 的 `themeSong` 对象；完全无 `ep.themeSong` 时保持 `undefined`。
  - `SourceCode/web/src/types/podcast.ts`：`ThemeSongInfo.audioUrl` 调整为可选字段 `audioUrl?: string`。
  - `SourceCode/pipeline/test/pipeline.test.mjs`：补充「有元数据无本地音频」场景回归测试。

---

## 受影响文件清单

- **设计文档**：
  - `Document/design-note.md`
  - `Document/architecture.md`
- **生产管线与测试**：
  - `SourceCode/pipeline/mix-episode.mjs`
  - `SourceCode/pipeline/sync-site.mjs`
  - `SourceCode/pipeline/test/pipeline.test.mjs`
- **前端类型、播放状态与组件**：
  - `SourceCode/web/src/types/podcast.ts`
  - `SourceCode/web/src/context/PlayerContext.tsx`
  - `SourceCode/web/src/components/AcousticParticleField.tsx`
  - `SourceCode/web/src/components/AudioControls.tsx`
  - `SourceCode/web/src/components/LyricsView.tsx`（新增）
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`
2. `node SourceCode/pipeline/sync-site.mjs`
3. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`

---

## 代码审查

- **审查范围**：[mix-episode.mjs](../../SourceCode/pipeline/mix-episode.mjs)、[sync-site.mjs](../../SourceCode/pipeline/sync-site.mjs)、[pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)、[podcast.ts](../../SourceCode/web/src/types/podcast.ts)、[PlayerContext.tsx](../../SourceCode/web/src/context/PlayerContext.tsx)、[AcousticParticleField.tsx](../../SourceCode/web/src/components/AcousticParticleField.tsx)、[AudioControls.tsx](../../SourceCode/web/src/components/AudioControls.tsx)、[LyricsView.tsx](../../SourceCode/web/src/components/LyricsView.tsx)、[RadioWorkspacePage.tsx](../../SourceCode/web/src/pages/RadioWorkspacePage.tsx)、[design-note.md](../design-note.md)、[architecture.md](../architecture.md)。
- **核查要点**：
  1. **主控条双态切换（方案 1A）**：[AudioControls.tsx](../../SourceCode/web/src/components/AudioControls.tsx) 在播放控制组旁新增 `同情绪音乐` 切换钮（宽屏附带截断歌名），切入音乐态后翻转为 `[ 朗读 | 音乐 ]` 分段胶囊；音乐态隐藏倍速选择器并替换为单曲循环图标按钮（`Repeat`）。
  2. **歌词为主 + 可切原文与氛围联动（方案 2）**：[LyricsView.tsx](../../SourceCode/web/src/components/LyricsView.tsx) 使用霞鹜文楷呈现歌词并将段标弱化为极细 `IBM Plex Mono` 眉标；[RadioWorkspacePage.tsx](../../SourceCode/web/src/pages/RadioWorkspacePage.tsx) 提供 `歌词 / 原文` 切换，看原文时屏蔽高亮与自动跟随，点击句子通过 `playEpisode` 自动切回朗读并从该句起播；[AcousticParticleField.tsx](../../SourceCode/web/src/components/AcousticParticleField.tsx) 音乐态保持纯白/银白暗房配色并以略舒展波幅响应；左栏指示在音乐播放时显示 `ON AIR · MUSIC`。
  3. **双轨独立记忆进度与静默切集（方案 3）**：[PlayerContext.tsx](../../SourceCode/web/src/context/PlayerContext.tsx) 按 `slug` 独立记忆 `{ narration, music }` 进度并在切轨时准确恢复与强制同步 `playbackRate` / `loop`；`selectEpisode()` 保持切集回到朗读态、归零且绝不自动播放。
  4. **无音频原生暗房提示与零 Suno 回退（方案 4）**：[mix-episode.mjs](../../SourceCode/pipeline/mix-episode.mjs) 与 [sync-site.mjs](../../SourceCode/pipeline/sync-site.mjs) 支持仅元数据时透出 `audioUrl: ""` 与完整歌词；无本地音频时界面仅呈现克制暗房提示「这个节目暂没有音乐表达」，经检索 `SourceCode/web/src/components`、`context`、`pages` 确认无任何 Suno 文本或外链回退。
  5. **回归证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `14 / 14` 通过（0 失败）；`node SourceCode/pipeline/sync-site.mjs` 成功同步 1 期节目至 `catalog.json`；`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` `0` 报错构建成功。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0005.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0005.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0005.md）做决策（工具不代答）。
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
    note: 已归档到 Document\archive\proposal-0005-20261129-merged.md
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
    note: Being 批准 proposal-0005 并立即实施
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
