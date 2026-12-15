# proposal-0020 首页默认最新一篇、文章飞书创建时间标记展示与 EP05 原文对齐

## 变更范围

Type-B（首页默认聚焦与文章时间标记展示设计变更）+ 附带单集内容同步（EP05 原文与朗读对齐）。

1. **EP05 飞书原文对齐（`SourceCode/episodes/ep-05-shedding-the-old-shell/`）**：
   - 已通过 `feishu-diff.mjs` 与飞书原文（`https://ccnz3jgnolv7.feishu.cn/wiki/R2g8wYqV5ij4tRkJ8NicKB3onjg`）逐行核对，除飞书首行回链引用外，唯一差异位于正文第 7 段（`script.md` 的 `## S02 正文` 第 1 句）：将「现实里几次很具体的落空」同步改为「现实里几次很真切的落空」。
   - 更新 `source/不想再来第二个今年，但旧壳子确实剥掉了.md` 与 `script.md`，仅重跑 `S02` 的本地 `being-tts` 克隆、词级对齐与全集校验（保留 `S01 / S03 / S04 / S05` 既有音色），再执行 `mix-episode.mjs` 重新打包 `dist/audio.mp3` 与 `dist/transcript.json`。
2. **每篇文章新增飞书创建时间标记并在页面内展示（数据管线 + 前端展示 + `architecture.md` + `design-note.md`）**：
   - 依据飞书开放 API `/wiki/v2/spaces/get_node` 实测获取 6 篇文章的真实创建时间（`node_create_time` 与 `obj_create_time` 完全一致，换算为北京时间 `UTC+8`）：
     - `01` `ep-01-small-foothold`：`2026-11-26 15:16:49`（`2026-11-26`）
     - `02` `ep-02-excitement-and-solitude`：`2026-12-06 12:06:41`（`2026-12-06`）
     - `03` `ep-03-unburdened-ai-talk`：`2026-12-07 11:53:58`（`2026-12-07`）
     - `04` `ep-04-open-road-ahead`：`2026-12-08 12:16:43`（`2026-12-08`）
     - `05` `ep-05-shedding-the-old-shell`：`2026-12-09 13:03:18`（`2026-12-09`）
     - `06` `ep-06-gentle-expectation`：`2026-12-09 17:23:43`（`2026-12-09`）
   - **数据层与管线**：更新 6 集 `episode.json`，将 `publishedAt` 对齐为飞书创建日期 `YYYY-MM-DD`，并新增 `createdAt` 保存精确北京时间 ISO 8601 时间戳（如 `2026-12-09T17:23:43+08:00`）；升级 `pull-feishu.mjs` 后续拉取新文章时自动获取飞书节点创建时间写入 `publishedAt` 与 `createdAt`（失败时回退当天日期）；升级 `sync-site.mjs` 将 `createdAt` 透出到 `catalog.json` 并在 `rss.xml` 优先复用。
   - **页面内展示**：
     - **单篇页 `/episode/:slug`（`SpreadReaderPage.tsx`）**：顶部眉区展示文章创建时间标记（`2026.12.09`，悬停提示精确至分 `写于 2026-12-09 17:23`），并在正文最后一段下方、文末「读完听歌」卡片上方落一枚右对齐暗房手记落款（细引线 + `写于 2026.12.09`）；
     - **首页 `/`（`CinemaEntrancePage.tsx`）**：聚焦篇章眉区极轻并置日期刻度（`06 / 06 · 第六回 · 2026.12.09 · 原声《温热的回响》`），保持桌面 `100dvh` 零滚动；
     - **全部小世界 `/worlds`（`AlbumSleeveCard.tsx`）**：封套卡片篇号行右侧极轻并置日期（`06` 与 `2026.12.09` 两端对齐），保持卡片比例整洁；
     - **无字原画灯箱（`ArtworkLightbox.tsx`）**：画外展签铭牌并置日期，画内保持零文字。
3. **首页 `/` 默认聚焦最新一篇（`CinemaEntrancePage.tsx` + `design-note.md`）**：
   - 保持全站书卷正序（`01 → N`）不变，确保底部徕卡刻度尺、`/worlds` 展厅与单篇「上一篇 / 下一篇」方向统一；
   - 初次打开首页 `/`（无 `preserveFocusSlug` 且无跨页播放会话时）默认聚焦最新一篇 `episodes[episodes.length - 1]`（当前为第 `06` 篇），首帧回退索引同步指向最新一篇以杜绝首帧闪回 `01`；
   - 保留从单篇或 `/worlds` 带 `preserveFocusSlug` 返回首页时的精准聚焦记忆，以及溢出滑动对焦环默认对准最新一篇的行为。

---

## 验收方式

- **EP05 对齐验收**：`feishu-diff.mjs` 复查正文零差异（除飞书首行回链）；`S02` 覆盖率校验通过，`dist/transcript.json` 与同步后的 `public/media/ep-05-shedding-the-old-shell/transcript.json` 中已为「现实里几次很真切的落空」，且新混音音频完整可播。
- **时间标记与首页默认最新一篇验收**：
  - 访问 `/` 首屏即聚焦最新一篇（当前 `06`），桌面 `1440×900` 保持 `100dvh` 零纵向溢出，眉区呈现对应飞书创建日期 `2026.12.09`；
  - 访问任意单篇 `/episode/:slug`（含桌面与 `390×844` 手机端），眉区与正文文末落款均清晰展示该篇对应飞书创建日期；
  - 访问 `/worlds`，每张卡片篇号行正确展示对应飞书创建日期且零溢出；
  - `node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并人工审阅 Playwright 真机截图。

## Agent 自检

- **分类**：Type-B；更新 [design-note.md](../design-note.md)（首页默认聚焦最新一篇、单篇／首页／展厅时间标记展示）与 [architecture.md](../architecture.md)（`createdAt` 与 `publishedAt` 对齐飞书创建时间契约），并附带 EP05 单集内容同步。
- **文档**：落地后同步更新 [design-note.md](../design-note.md)、[architecture.md](../architecture.md)，归档时追加 [INDEX.md](../archive/INDEX.md) 与 `S6-change-report.md`。
- **契约与打包**：向后兼容地新增可选字段 `createdAt` 并对齐 `publishedAt`；不改动前端路由、构建命令或 Cloudflare Pages 部署形态；注意保护工作区既有未提交改动。

## 代码审查

- **EP05 飞书原文对齐与 S02 重录混音（`SourceCode/episodes/ep-05-shedding-the-old-shell/`）**：核对本地原稿、`script.md` 与 `dist/transcript.json` 已将 `S02` 第 1 句同步为「现实里几次很真切的落空」，`feishu-diff.mjs` 复查除飞书顶部回链外 19/19 行逐字一致；仅重跑 `S02` 本地 `being-tts` 克隆与词级对齐（`S02` 423 字转写覆盖率 100%，全集 5/5 通过），`mix-episode.mjs` 保留既有 `mixOptions`、配套音乐与歌词时间轴无损重新打包。无阻塞问题。
- **飞书创建时间数据契约与拉取／同步管线（`paths.mjs`、`pull-feishu.mjs`、`sync-site.mjs`、6 集 `episode.json`）**：核对 6 集 `publishedAt` 与 `createdAt` 严格对应飞书开放 API `/wiki/v2/spaces/get_node` 返回的真实创建时间（UTC+8）；`formatFeishuTimestamp()` 采用纯 UTC+8 偏移计算，不依赖宿主系统时区并对空值／非法时间戳安全返回 `null`；`pull-feishu.mjs` 拉取新文章时自动获取飞书创建时间并在异常时优雅回退当日日期；`sync-site.mjs` 向后兼容地透出 `createdAt`、按日期→`createdAt`→`episodeNumber` 稳定倒序排列并在 `rss.xml` 优先复用 `createdAt`。无阻塞问题。
- **首页默认最新一篇与页面时间标记展示（`CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`、`AlbumSleeveCard.tsx`、`ArtworkLightbox.tsx`、`media.ts`、`podcast.ts`）**：核对全站保留 `01 → N` 书卷正序，首页直接进入时默认聚焦最新一篇（`episodes[episodes.length - 1]`）且首帧回退索引一致零闪烁，跨页返回携带 `preserveFocusSlug` 仍精准保留原聚焦篇章；单篇页顶部眉区与正文文末落款均以语义化 `<time>` 呈现「写于 YYYY.MM.DD」（悬停精确到分），首页眉区、展厅卡片（无前缀冲突的 `sleeve-date`）与无字灯箱展签同步呈现日期刻度，并修复窄屏眉区换行孤点问题。无阻塞问题。
- **验证与真机视觉自检证据**：`git diff --check` 无空白错误；`sync-site.mjs` 完成 6 集同步与 1535 字思源宋体子集重建；`node --test SourceCode/pipeline/test/pipeline.test.mjs`（31/31 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 13/13 通过）；亲自审阅桌面与 `390px` 移动端真机截图（`desktop-cinema-home-latest.png`、`desktop-worlds-gallery.png`、`desktop-spread-music-reading.png`、`desktop-spread-colophon-date.png`、`desktop-artwork-lightbox.png`、`mobile-390-cinema-home.png`、`mobile-390-spread-narration.png`），确认首页默认落于第 `06` 篇、时间标记排印克制清晰、零行尾孤点且桌面 `100dvh` 与窄屏全链路零溢出，工作区既有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0020.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0020.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0020（首页默认最新一篇 + 飞书创建时间标记与页面展示 + EP05 原文对齐与 S02 重录混音）？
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
    note: 已归档到 Document\archive\proposal-0020-20261215-merged.md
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
    note: Being 明确批准并实施 proposal-0020
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
