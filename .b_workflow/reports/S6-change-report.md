# S6 需求变更报告 — BeingPodcast

## 门禁结论

- 当前阶段：`S6` → 已归档合入并推进回 `S5`
- 变更提案：[proposal-0004-20261128-merged.md](../../Document/archive/proposal-0004-20261128-merged.md)（状态：`ARCHIVED`，分类：`Type-B`）
- 归档索引：[INDEX.md](../../Document/archive/INDEX.md)
- 设计文档版本：`Document/design-note.md`（`1.0.3` → `1.0.4`，快照已归档至 [design-note-v1.0.3.md](../../Document/archive/design-note-v1.0.3.md) ）

## Agent 自检

- **分类与归档闭环**：`proposal-0004` 获 Being 批准（`pa-approve`）后完成管线底座升级（`build-slogans.mjs`、`timeline.mjs`、`mix-episode.mjs`、`sync-site.mjs`、`site.json`、`podcast.ts`），通过全部验证（`node --test SourceCode/pipeline/test/pipeline.test.mjs` `13 / 13` 通过、`build-slogans.mjs --dry-run` 退出码 0、`pnpm --dir SourceCode/web run build` 0 报错）、只读代码审查（`review-verdict: pass`），并经 `bwf.js verify` 与 `bwf.js archive` 正式归档至 `ARCHIVED`。
- **文档同步**：已更新 [design-note.md](../../Document/design-note.md) 、[architecture.md](../../Document/architecture.md) 与 [episode-workflow.md](../../Document/episode-workflow.md) 。

## 待决 [V]/[H]

- 无（`proposal-0004` 全部门禁已闭环）。

## 决策索引

- 已归档变更提案：[proposal-0004-20261128-merged.md](../../Document/archive/proposal-0004-20261128-merged.md)
- 五要素能力调研：[单集五要素与能力补齐调研.md](../../Document/research/%E5%8D%95%E9%9B%86%E4%BA%94%E8%A6%81%E7%B4%A0%E4%B8%8E%E8%83%BD%E5%8A%9B%E8%A1%A5%E9%BD%90%E8%B0%83%E7%A0%94.md)
- 更新后设计锁定：[design-note.md](../../Document/design-note.md)
- 架构与数据契约：[architecture.md](../../Document/architecture.md)
- 归档历史索引：[INDEX.md](../../Document/archive/INDEX.md)

## Type-C 代码缺陷留痕（2026-11-29）

- **缺陷现象**：在页面选中或播放句子时，高亮文本偶发显示错字、乱码标点（`﹌`、`Ｂ`）或 Whisper 句尾静音幻觉文字（如 `明镜需要您的支持`、`字幕志愿者 李宗盛`、`优优独播剧场` 等），且音频元数据尚未就绪时点选句子会从 `00:00` 开始播放。
- **修复落点**：
  1. [timeline.mjs](../../SourceCode/pipeline/lib/timeline.mjs)：新增 `alignWordsToSentenceText()`，通过字词级 LCS 对齐、静音零时长幻觉剔除与区间插值，把 Whisper 词级时间戳映射回 `sent.text` 原始字符序列，已重生成 `SourceCode/episodes/ep-01-small-foothold/dist/transcript.json`（53 句 100% 与原稿一致）。
  2. [TranscriptView.tsx](../../SourceCode/web/src/components/TranscriptView.tsx)：`renderSentenceText` 仅在 `sent.words` 拼接结果完全等于 `sent.text` 时逐词高亮，否则按比例高亮原始 `sent.text`，杜绝脏 ASR 词条污染界面。
  3. [PlayerContext.tsx](../../SourceCode/web/src/context/PlayerContext.tsx)：新增 `flushPendingSeek()` 并在 `audio.readyState < 1` 时缓存目标时间至 `pendingSeekRef`，避免首屏元数据未就绪前点选句子回退到片头。
  4. [pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)：补充 Whisper 幻觉剔除、乱码标点还原与单调时间戳回归用例，17 / 17 全绿。
- **只读自审**：已核对全部改动 diff 与构建产物，无阻塞问题，不涉及 design / 契约修改。

## 下一步

推进至 `S5`，随后开始第一集《AI 很快，我所能确认的落脚点很小》单集内容生产（Slogan 母版合成 + 口播稿 TTS + 确认预算后生成封面与 BGM 混音），并在完成 S6 变更 2（独立播放配套音乐交互）后统一进行价值验收。

<!-- BEGIN_BWF_STATE -->

```yaml
verify: []
human_verify: []
result:
  proposal-approved:
    status: pending
    choice: pa-approve
    note: ""
    by: user
```

<!-- END_BWF_STATE -->
