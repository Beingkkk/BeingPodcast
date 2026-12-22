# proposal-0030 原声音乐三态循环播放与首尾回绕切曲（Type-B）

## 背景与问题

首页 `/` 默认聚焦最新一篇（如当前第 07 / 08 篇），而全辑原声队列按 `01 → N` 书卷正序排列。当前播放器（`PlayerContext.tsx`）仅支持「单曲循环」布尔开关，未开启单曲循环时在最后一首播完后直接停止，且首尾曲目的「上一首 / 下一首」按钮处于置灰不可用状态 -- 用户在首页点播最新一篇的音乐后，曲终无法自动衔接回 `01` 继续循环收听。

---

## 变更范围与设计方案

本变更属 **Type-B**（同步更新 `Document/design-note.md` 中双轨播放控台与全辑连播循环契约），零新增依赖、零后端与数据契约变更。

### 1. 播放状态机升级为三态循环（`SourceCode/web/src/context/PlayerContext.tsx`）

- 新增 `MusicLoopMode = 'list' | 'one' | 'off'`，默认值为 **`'list'`（列表循环）**，并提供 `cycleMusicLoopMode` 与 `setMusicLoopMode`；向后兼容保留 `isMusicLoop`（等同 `musicLoopMode === 'one'`）与 `toggleMusicLoop`（委托循环切换）。
- **三态行为定义**：
  - **`list`（列表循环，默认）**：曲终自动顺延播放下一首，**最后一首（如 07 / 08）播完后自动回绕至 `01` 并无缝续播**（队列仅 1 首时从头重播）；手动「上一首 / 下一首」与系统媒体键（`previoustrack` / `nexttrack`）同样支持首尾循环切曲；
  - **`one`（单曲循环）**：开启原生 `<audio>.loop = true` 自动重播当前曲目；手动点击「上一首 / 下一首」仍支持首尾循环切曲并保留单曲循环态；
  - **`off`（顺序播放）**：按序播放至最后一首后自然停止，首尾上下曲按钮按边界置灰。
- **状态保护与跨页协同修复**：
  - 静默切篇（`selectEpisode`）不再意外清空用户选定的循环模式；
  - 修复 `onEnded` 自动切曲时因原生 `<audio>` 先触发 `pause` 再触发 `ended` 引起的短暂 `isPlaying: false` 抖动，确保用户在单篇页停留于当前播放篇章时，曲终回绕至 `01` 可稳定跟随跳转至 `/episode/<01>` 并对齐歌词；若用户正边听后台原声边读另一篇正文（`proposal-0018`），自动回绕仅更新底部暗房浮条，绝不抢跳打断阅读。

### 2. 全站控台与单篇切曲联动（`UnifiedTrackConsole.tsx`、`AlbumFloatingBar.tsx`、`SpreadReaderPage.tsx`）

- 沿用现有循环按钮位置，零新增视觉噪点，点击按 **`列表循环 → 单曲循环 → 顺序播放`** 切换并区分清晰图标与视觉态（均附 `data-loop-mode` 与完整无障碍文案）：
  - **`list`**：`<Repeat weight="bold" />` 暖香槟金微亮态（提示「列表循环 · 播完自动回到 01」）；
  - **`one`**：`<RepeatOnce weight="bold" />` 象牙白高亮态（提示「单曲循环」）；
  - **`off`**：`<Repeat weight="regular" />` 暗房静默态（提示「顺序播放 · 播完最后一首停止」）。
- **移动端补齐**：在 `AlbumFloatingBar.tsx` 中放开小屏循环按钮展示，确保 `320px / 390px` 手机端在首页与展厅也可直接查看与切换循环模式且保持零横向溢出。
- **单篇首尾切曲同步**：`SpreadReaderPage.tsx` 的 `handleStepMusicTrack` 与 `UnifiedTrackConsole.tsx` 的上下曲禁用态与 `musicLoopMode` 保持一致 -- 在 `list` / `one` 模式下，最后一篇点「下一首」直接切至 `01`，第一篇点「上一首」直接切至最后一篇。

### 3. 文档与测试同步

- **`Document/design-note.md`**：同步更新 `MH-2` 浮窗控条、`MH-4` 统一双轨控台及验收场景中的循环模式说明。
- **`SourceCode/web/e2e/stage-effects.spec.ts` & `player-mobile.spec.ts`**：新增端到端回归用例，真实触发最后一首原声 `ended` 事件验证自动回绕至 `01`、单曲循环与顺序播放停播三态切换、首尾上下曲回绕，以及 `320px / 390px` 窄屏零溢出。

---

## 边界说明（不改动范围）

- 默认聚焦**原声音乐**循环（文章朗读 `narration` 保持单篇读完自然收尾；如需朗读也支持自动连播回绕，可在审批时一并提出）。
- 不修改后端管线、音频文件与 `catalog.json` / `transcript.json` 数据契约；不自动提交 Git 或部署线上环境。

---

## 验收方式

1. 首页 `/` 聚焦最后一篇（如 08 / 07）点播原声，默认处于 `list`（列表循环），最后一首播完后自动切至 `01` 继续播放，暗房封面与刻度尺同步回绕至 `01`；
2. 点击循环按钮依次在 `列表循环 (list) → 单曲循环 (one) → 顺序播放 (off)` 间切换，图标与态明确区分：`one` 态开启原生 `audio.loop`、`off` 态在最后一首播完自然停止且下一首置灰；
3. 在 `list` / `one` 态下，最后一首点「下一首」切到 `01`，`01` 点「上一首」切到最后一首；在单篇页当前播放篇曲终回绕时路由与歌词同步跳转至 `01`，异篇伴听时仅浮条切曲不抢跳正文；
4. 重跑 `sync-site.mjs`（保证静态字体子集同步）、`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`node SourceCode/pipeline/lib/deploy-preflight.mjs` 与 `pnpm --dir SourceCode/web run test:e2e` 全绿，并完成桌面与 `390px` 移动端截图视觉自检。

## Agent 自检

- **地板分类**：`Type-B`（涉及 `Document/design-note.md` 双轨播放控台交互契约升级，不涉及架构数据契约变更）。
- **契约与打包**：零新增运行时依赖、零数据格式破坏，沿用既有静态构建与 Cloudflare Pages 部署命令；新增 UI 汉字由 `sync-site.mjs` 自动同步至静态双层字体子集并经 `deploy-preflight.mjs` 核验。

## 代码审查

只读复核本提案全部 7 处变更文件（`PlayerContext.tsx`、`UnifiedTrackConsole.tsx`、`AlbumFloatingBar.tsx`、`SpreadReaderPage.tsx`、`Document/design-note.md`、`stage-effects.spec.ts`、`player-mobile.spec.ts`）与构建产物（`git diff --check` 零空白异常，既有未提交改动完好保留）：

1. **状态机与边界安全性（`PlayerContext.tsx`）**：新增 `MusicLoopMode = 'list' | 'one' | 'off'`（默认 `'list'`）并兼容保留 `isMusicLoop` / `toggleMusicLoop`；`onEnded` 在 `list` 态下曲终自动顺延并在末尾无缝回绕至 `playable[0]`（单曲队列亦安全从头重播），同步维持 `isPlayingRef` / `setIsPlaying(true)` 消除原生 `pause -> ended` 间隙抖动且在 `play().catch` 时双端重置防状态漂移；`audio.loop` 严格只在音乐轨 `one` 态开启；`selectEpisode` 不再覆盖用户已选循环模式；`playStepAlbumTrack` 与 `hasPrevAlbumTrack` / `hasNextAlbumTrack` 在 `list` / `one` 态支持首尾循环切曲，在 `off` 态严守首尾置灰与播完停播。无阻塞问题。
2. **控台一致性与跨页协同（`UnifiedTrackConsole.tsx`、`AlbumFloatingBar.tsx`、`SpreadReaderPage.tsx`）**：共享 `MUSIC_LOOP_META` 文案与无障碍属性，使用 `Repeat`（香槟金微亮 `list` / 暗房静默 `off`）与 `RepeatOnce`（象牙白高亮 `one`）清晰区分三态；手机端 `AlbumFloatingBar` 放开循环按钮并经 `320px` 与 `390px` 实测零横向溢出；单篇 `handleStepMusicTrack` 与 `canStepPrev` / `canStepNext` 同步遵循 `musicLoopMode`，且保留异篇伴听回绕不抢跳正文（`proposal-0018`）契约。无阻塞问题。
3. **字体子集、回归与视觉自检证据**：`sync-site.mjs` 完成静态双层中文字体同步（核心 `483` 字 `103 KB` + 扩展 `1030` 字 `188 KB`）；`pipeline.test.mjs` `41/41`、`tsc --noEmit && vite build`、`deploy-preflight.mjs`（`catalog v=6b6e16a1`）及 Playwright Chrome 全量 `20/20`（含最后一首真实音频 `ended` 回绕至 `01`、三态切换、单篇跟随与异篇伴听不抢跳）全部通过；已亲自核验桌面三态浮条／单篇控台及 `320px` / `390px` 移动端截图。无阻塞问题。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0030.md')"
  - id: regression
    desc: 管线测试、类型检查、生产构建、上线预检与端到端测试全绿
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build && node SourceCode/pipeline/lib/deploy-preflight.mjs && pnpm --dir SourceCode/web run test:e2e
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0030.md','utf8')) ? 0 : 1)\""
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0030（原声音乐三态循环播放与首尾回绕切曲 Type-B）？
    options:
      - id: pa-approve
        choice: 批准，按方案落地并验证
        status: pass
      - id: pa-revise
        choice: 需要修改方案
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂不采纳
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
    note: 已归档到 Document\archive\proposal-0030-20261222-merged.md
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
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准按方案落地（原声音乐三态循环，默认列表循环）
    by: user
    choice_text: 批准，按方案落地并验证
```

<!-- END_BWF_STATE -->
