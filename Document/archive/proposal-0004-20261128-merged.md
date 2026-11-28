# Type-B 变更提案：proposal-0004 — 管线底座升级（Slogan 母版、BGM 无缝循环与配套音乐契约）

## 变更元信息

- **提案编号**：`proposal-0004`
- **地板分类**：`Type-B`（设计变更：触及 `Document/design-note.md` MH-3 内容管线边界与 `Document/architecture.md` 数据契约及混音链）
- **触发来源**：S5 通过后接入首篇真实飞书文章与单集五要素能力补齐（阶段 1 / S6 变更 1）
- **受影响文档**：[design-note.md](../design-note.md) 、[architecture.md](../architecture.md) 、[episode-workflow.md](../episode-workflow.md) 

---

## 变更动机与设计决策（对齐 Being 已确认 5 项决策）

为接入真实长文与单集五要素生产能力，在不改动当前官网 UI 交互与不引入冗余字段的前提下，先升级 `SourceCode/pipeline/` 生产底座与共享数据契约：

### 1. 全站复用片头 / 片尾 Slogan 母版（决策 1 · 方案 A）

- **配置扩展**（`SourceCode/config/site.json`）：新增 `slogans` 对象，集中维护 `introText`、`outroText`、`introAudio: "audio/intro.wav"`、`outroAudio: "audio/outro.wav"` 与 `sloganGap: 0.8`。
- **母版合成脚本**（新增 `SourceCode/pipeline/build-slogans.mjs`）：调用 `being-tts` 的 `clone.py` 一次性合成并落盘 `SourceCode/config/audio/intro.wav` 与 `outro.wav`（支持 `--seed` / `--force` 精调，确保跨单集音色、情绪与停顿一致）。
- **时间轴精确偏移**（`SourceCode/pipeline/lib/timeline.mjs`）：`buildEpisodeTranscript()` 支持可选参数 `introSloganDurationSec`、`outroSloganDurationSec`、`sloganGap`。当存在母版时，正文起始偏移设为 `introPad + introSloganDurationSec + sloganGap`，总时长计入尾部 `sloganGap + outroSloganDurationSec + outroPad`，保证前端逐句/逐词高亮与最终音频完全同步；无母版或开启 `--no-slogans` 时保持 100% 向后兼容。
- **混音自动拼入**（`SourceCode/pipeline/mix-episode.mjs`）：自动检测 `site.json` 声明的母版 WAV，依次拼接「`introPad` + 片头 Slogan + `sloganGap` + 正文各场 + `sloganGap` + 片尾 Slogan + `outroPad`」，同时提供 `--no-slogans` 开关。

### 2. BGM 交叉淡化无缝循环（来源无关）

- **无缝交叉循环**（`SourceCode/pipeline/mix-episode.mjs`）：废除 `-stream_loop -1` 硬循环；先探测 `assets/bgm.{mp3,wav,m4a}` 实际时长（WAV 读头或 FFmpeg 探测），短于全集总长时按需计算重复段数，通过 FFmpeg `acrossfade=d=3:c1=tri:c2=tri` 平滑拼接后裁切至总长，再接入既有 `highpass=f=80,lowpass=f=8500`、`sidechaincompress` 侧链闪避与 `alimiter=limit=0.95`。
- **来源中立**：混音链只消费 `assets/bgm.{mp3,wav,m4a}`，兼容后续由 `gemini-aigc` 生成的纯器乐或从主题曲分离出的伴奏轨。

### 3. 配套音乐管线归档与数据契约就绪（决策 2 · 暂不动 UI）

- **转码与元数据同步**（`SourceCode/pipeline/mix-episode.mjs`）：自动检测 `assets/theme-song.{mp3,m4a,wav}` 与 `assets/theme-song.json`；音频存在时，`.mp3` 直接复制、`.m4a`/`.wav` 通过 `resolveFfmpeg()` 转码输出为 `dist/theme-song.mp3`（`192k`），并将 `themeSong`（`title`、`styleTags`、`lyrics`、`durationSec`、`sunoUrl`）及 `files.themeSong` 同步写回 `episode.json`。
- **站点索引透出**（`SourceCode/pipeline/sync-site.mjs`）：汇总 `catalog.json` 时，若 `dist/<themeSong>` 存在则透出可选字段 `themeSong: { title, audioUrl, audioBytes, durationSec, styleTags, lyrics, sunoUrl }`。
- **前端类型预埋**（`SourceCode/web/src/types/podcast.ts`）：补充 `ThemeSongInfo` 与 `EpisodeItem.themeSong?: ThemeSongInfo` 类型定义（本提案仅更新类型，独立播放按钮与歌词视图留待 S6 变更 2 专项设计）。

### 4. 导语校验与示例目录清理边界（决策 3 & 5）

- **只保留精炼导语**：遵循决策 3，不新增 `summaryDetail` 与 `takeaways` 字段，维持 `episode.json` 中单一 `summary` 字段；`sync-site.mjs` 对非 demo 单集 `summary` 为空时输出明确警告日志，但不阻塞本地调试。
- **示例清理时机**：保留 `SourceCode/pipeline/generate-demo.mjs` 作为离线测试工具；`ep-01-human-agent-boundary` 与 `ep-02-abstraction-not-vanishing` 两个示例目录待本提案批准且第一集真实单集 `ep-01-small-foothold` 产出完整 `dist/` 后再经确认清理，避免本地官网出现空集。

---

## 受影响文件清单

- **设计文档**：
  - `Document/design-note.md`
  - `Document/architecture.md`
  - `Document/episode-workflow.md`
- **配置与生产管线**：
  - `SourceCode/config/site.json`
  - `SourceCode/pipeline/build-slogans.mjs`（新增）
  - `SourceCode/pipeline/lib/timeline.mjs`
  - `SourceCode/pipeline/mix-episode.mjs`
  - `SourceCode/pipeline/sync-site.mjs`
  - `SourceCode/pipeline/test/pipeline.test.mjs`
- **前端类型**：
  - `SourceCode/web/src/types/podcast.ts`

## 回归验证计划

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs`（覆盖 Slogan 偏移计算、BGM 交叉淡化参数构造与 `themeSong` 契约单测，全部通过）
2. `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`（0 报错）

---

## 代码审查

- **审查范围**：[site.json](../../SourceCode/config/site.json)、[build-slogans.mjs](../../SourceCode/pipeline/build-slogans.mjs)、[timeline.mjs](../../SourceCode/pipeline/lib/timeline.mjs)、[mix-episode.mjs](../../SourceCode/pipeline/mix-episode.mjs)、[sync-site.mjs](../../SourceCode/pipeline/sync-site.mjs)、[pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)、[podcast.ts](../../SourceCode/web/src/types/podcast.ts)、[design-note.md](../design-note.md)、[architecture.md](../architecture.md)、[episode-workflow.md](../episode-workflow.md)。
- **核查要点**：
  1. **全站 Slogan 母版与时间轴一致**：`site.json` 已固化定稿片头/片尾文本与路径；`build-slogans.mjs` 导出 `buildSloganScriptMarkdown` 并以临时目录 + `finally` 清理调用 `clone.py`；`mix-episode.mjs` 拼接顺序（`introPad` → `introSlogan` → `sloganGap` → 正文 → `sloganGap` → `outroSlogan` → `outroPad`）与 `timeline.mjs` `introOffsetSec` / `totalDurationSec` 严格一致，无母版或 `--no-slogans` 时 100% 向后兼容。
  2. **BGM 交叉淡化无缝循环**：`buildBgmLoopFilter` 对短于总长的 BGM 自动按有效跨度计算 `asplit` 段数并链式衔接 `acrossfade=d=3.000:c1=tri:c2=tri`，避免 `-stream_loop -1` 硬截断；无法探测时长时安全回退。
  3. **配套音乐契约与 UI 零改动**：`mix-episode.mjs` 支持复制 `.mp3` 或通过 `ffmpeg` 转码 `.m4a`/`.wav` 为 `dist/theme-song.mp3` 并同步元数据；`sync-site.mjs` 与 `podcast.ts` 按可选 `themeSong` 字段透出与声明，未改动任何前端 UI 组件，未引入 `summaryDetail` / `takeaways`；保留示例目录与 `generate-demo.mjs`。
  4. **回归证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `13 / 13` 通过（0 失败）；`node SourceCode/pipeline/build-slogans.mjs --dry-run` 退出码 0；`pnpm --dir SourceCode/web run build`（含 `tsc --noEmit` 与 `vite build`）0 报错构建成功。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-B 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0004.md')?0:1)"
  - id: regression
    desc: 回归测试与构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0004.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-B 变更提案（Document/changes/proposal-0004.md）做决策（工具不代答）。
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
    note: 已归档到 Document\archive\proposal-0004-20261128-merged.md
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
    note: Being 批准 S6 变更 1，确认 Slogan 逐字稿定稿与 BGM 路线 A
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
