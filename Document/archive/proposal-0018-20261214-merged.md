# proposal-0018 跨篇浏览不默认切换音频：保持既有播放不断流

## 变更范围

Type-B。修订 [design-note.md](../design-note.md) 中 `MH-2`、`MH-4` 与 `VS-4` 关于**切篇与进入单篇时的音频保持规则**：

> 核心原则：**只要用户没有主动点击目标篇的播放（音频或文稿朗读），系统绝不默认切换或暂停当前全局音频。**无论从首页点「翻开这一篇」、从 `/worlds` 点开某篇、从灯箱进入某篇，还是在单篇页点「上一篇 / 下一篇」翻页，只要此前已有正在播放的音频（原声曲或文稿朗读），不管是不是当前打开的这一篇，都保持原音频继续播放不断流；同时仍坚持绝不自动播放新篇章。

不改动管线脚本、媒体数据契约与第三方依赖，完整保护工作区既有未提交改动。

---

### 具体改动设计

#### 1. 单篇页跨篇不断流与异篇浮条接管（`SpreadReaderPage.tsx`）

- **移除跨篇强停与强切**：
  - 进入 `/episode/:slug` 且 `currentEpisode.slug !== activeEpisode.slug` 时，若此前处于播放态或存在未关闭的浮窗会话（`isPlaying || isFloatingSession || isAlbumSession`），**不再调用 `selectEpisode(activeEpisode)`**，完整保留既有音频继续播放；仅将本页本地 UI 复位至本篇的「文章正文」与待播态控台（本篇封面、黑胶与正文保持静默待播，不误联动异篇节奏或进度）。
  - 单篇页底部「上一篇 / 下一篇」导航（`handleNavigateChapter`）遵循同一规则：不再因翻页而调用 `selectEpisode` 打断正在播放的音频。
  - 若此前从未播放且无活跃会话，依然静默停留在目标篇正文、绝不自动播放。
- **防止连播顺延劫持异篇阅读**：
  - 修正全辑连播自动跳转逻辑：仅当用户此前停留的正是正在播放的那一篇（同篇连播自然播毕顺延下一首）时才自动跟随翻页；若用户本就在边听 A 篇边读 B 篇，绝不抢跳离开 B 篇。
- **异篇续播底部暗房浮条**：
  - 在 `SpreadReaderPage` 中，当 `!isThisEpisode && currentEpisode && (isPlaying || isFloatingSession || isAlbumSession)` 时，底部轻柔展示既有 `<AlbumFloatingBar tone="dark" />`（与同篇手机迷你条互斥），便于随时暂停、调进度、切换倍速／声道或点「翻开此篇」一键回到正在播放的那一篇；当用户主动点击本篇控台播放、本篇正文句子或本篇黑胶时，才切换至本篇音频并自动收起异篇浮条。

#### 2. 首页保持用户聚焦篇章不被既有音频强行拉回（`CinemaEntrancePage.tsx`）

- 当用户带着明确目标篇章返回首页（`location.state.preserveFocusSlug`），或打开首页时已有后台音频在播，初始化时以当前播放键对齐同步基线、**不再用后台播放篇章覆盖用户正在查看或刚退回的聚焦篇章**；
- 仅当停留在首页期间，后台音频发生新的切曲（如连播自然顺延至下一首或浮窗手动切上下曲）时，再温柔同步聚焦到新曲目；用户未点播放时，翻阅首页与进入单篇均不默认切换音频。

---

## 验收方式

- **跨篇继续播放不断流（原声曲与文稿朗读双路径）**：
  - 首页播放 EP01 原声曲（或文稿朗读），切换到 EP03 聚焦并点击「翻开这一篇」进入 `/episode/<ep03>`：验证 EP01 音频继续播放不断流（`<audio>` 未暂停、底部 `album-floating-bar` 显示 EP01 正在播放），EP03 书页静默展示正文与待播控台；
  - 在 EP03 书页点击底部「下一篇」翻至 EP04：验证 EP01 仍继续播放不中断；
  - 从 EP04 点击「← 首页」返回 `/`：验证首页仍稳停在 EP04 聚焦位、EP01 仍继续播放不断流；
  - 在单篇页主动点击本篇「播放朗读」或正文句子：验证此时才切换为本篇播放并自动收起异篇底部浮条。
- **工程与回归门禁**：
  - `node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并复核桌面与移动端真机截图。

## Agent 自检

- **分类**：Type-B；修订 [design-note.md](../design-note.md) 中跨篇进入单篇与翻页的音频保持规则，需经 Being 批准后实施。
- **文档**：批准并实施后同步更新 [design-note.md](../design-note.md)（`MH-2`、`MH-4`、`VS-4`），归档时追加 [INDEX.md](../archive/INDEX.md)。
- **契约与打包**：不改动数据契约、路由、依赖或构建部署形态。

## 代码审查

- **单篇跨篇不断流与异篇浮条接管（`SpreadReaderPage.tsx`）**：核对路由进入异篇与 `handleNavigateChapter` 在 `isPlaying || isFloatingSession || isAlbumSession` 成立时不再调用 `selectEpisode`，既不掐停也不默认切换原音频；新增 `wasAlignedToActiveSlugRef` 精确区分「同篇连播顺延」与「异篇阅读」，杜绝全辑连播抢跳离开当前文章；`hasOtherEpisodeAudio` 精准在异篇挂起或播放时呈现 `<AlbumFloatingBar tone="dark" />` 并与同篇手机迷你条严格互斥，点击本篇播放后自动接管并收起异篇浮条。无阻塞问题。
- **首页聚焦保持（`CinemaEntrancePage.tsx`）**：核对 `lastSyncedTrackKeyRef` 挂载初值同步当前后台播放键，保证从异篇单篇返回首页时尊重 `preserveFocusSlug` 保留用户所看篇章，不被后台异篇播放强行拉回，同时保留首页停留期间主动切曲或连播顺延的跟进体验。无阻塞问题。
- **验证与真机视觉自检证据**：`git diff --check` 无空白错误；`node --test SourceCode/pipeline/test/pipeline.test.mjs`（29/29 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 13/13 通过，含新增跨篇原声与文稿朗读不断流、翻页不断流、回首页保留聚焦及主动点播目标篇收起异篇浮条全链路断言）；审阅 `desktop-spread-other-episode-continuing.png` 真机截图，确认 EP03 单篇页静默展示、底部 EP01 续播浮条清晰无遮挡，工作区既有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0018.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0018.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0018 并按此方案改为「未主动点击播放时不默认切换音频、跨篇保持既有播放不断流」？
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
    note: 已归档到 Document\archive\proposal-0018-20261214-merged.md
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
    note: "warning: in the working copy of '.b_workflow/reports/S6-change-report.md', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0018 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
