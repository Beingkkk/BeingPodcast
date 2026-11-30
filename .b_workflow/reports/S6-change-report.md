# S6 需求变更报告 — BeingPodcast

## 门禁结论

- 当前变更：`proposal-0007`（`Type-A`），已获 Being 批准，机器门禁全绿并归档为 `ARCHIVED`。
- 归档文件：[proposal-0007-20261130-merged.md](../../Document/archive/proposal-0007-20261130-merged.md)。
- 文档快照：[architecture-v1.0.0.md](../../Document/archive/architecture-v1.0.0.md)；当前架构文档版本为 `1.0.1`。
- 归档索引：[INDEX.md](../../Document/archive/INDEX.md)。

## Agent 自检

- **分类与归档**：新增云端执行与第二 TTS 引擎按 `Type-A` 处理；审批、回归、审查、提交、归档均闭环。
- **验证结论**：`colab-executor` 本地 9 项自检通过，CLI T4 探针与 IndexTTS 新入口真实任务均完成产物哈希校验；新入口对齐生成 86 个词级节点，ASR 覆盖率 100%。项目 17 项测试、TypeScript 检查与生产构建通过。
- **文档同步**：已同步 [architecture.md](../../Document/architecture.md) 与 [episode-workflow.md](../../Document/episode-workflow.md)；未修改 `design-note.md`。
- **契约与打包**：未改变单集数据契约、默认 Qwen 生产链、前端平台范围、打包产物或构建命令，无需额外打包变更。
- **资源收尾**：本次 CLI T4 已停止；余额 1024.01 → 1022.30 CCU。剩余 2 个浏览器会话保持原状。

## 待决 [V]/[H]

- 无流程门禁待决。主观音色价值判断由 Being 试听 `Document/research/being-indextts-2.5-sample.wav` 后完成。

## 决策索引

- 变更审批与验证证据：[proposal-0007-20261130-merged.md](../../Document/archive/proposal-0007-20261130-merged.md)
- 架构与数据契约：[architecture.md](../../Document/architecture.md)
- 单集操作入口：[episode-workflow.md](../../Document/episode-workflow.md)
- 归档历史索引：[INDEX.md](../../Document/archive/INDEX.md)

## Type-C 代码缺陷留痕（2026-11-29）

- **缺陷现象**：在页面选中或播放句子时，高亮文本偶发显示错字、乱码标点（`﹌`、`Ｂ`）或 Whisper 句尾静音幻觉文字（如 `明镜需要您的支持`、`字幕志愿者 李宗盛`、`优优独播剧场` 等），且音频元数据尚未就绪时点选句子会从 `00:00` 开始播放。
- **修复落点**：
  1. [timeline.mjs](../../SourceCode/pipeline/lib/timeline.mjs)：新增 `alignWordsToSentenceText()`，通过字词级 LCS 对齐、静音零时长幻觉剔除与区间插值，把 Whisper 词级时间戳映射回 `sent.text` 原始字符序列，已重生成 `SourceCode/episodes/ep-01-small-foothold/dist/transcript.json`（53 句 100% 与原稿一致）。
  2. [TranscriptView.tsx](../../SourceCode/web/src/components/TranscriptView.tsx)：`renderSentenceText` 仅在 `sent.words` 拼接结果完全等于 `sent.text` 时逐词高亮，否则按比例高亮原始 `sent.text`，杜绝脏 ASR 词条污染界面。
  3. [PlayerContext.tsx](../../SourceCode/web/src/context/PlayerContext.tsx)：新增 `flushPendingSeek()` 并在 `audio.readyState < 1` 时缓存目标时间至 `pendingSeekRef`，避免首屏元数据未就绪前点选句子回退到片头。
  4. [pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)：补充 Whisper 幻觉剔除、乱码标点还原与单调时间戳回归用例，17 / 17 全绿。
- **只读自审**：已核对全部改动 diff 与构建产物，无阻塞问题，不涉及 design / 契约修改。

## Type-C 验收反馈留痕（2026-11-30）

- **验收结论**：Being 否决 IndexTTS-2.5 同稿样本，原因是音色不像本人、气氛不适合播客；不进入正式单集，不替换 Qwen，不继续消耗 Colab CCU 换 seed。
- **处理**：IndexTTS 入口与文档仅保留为实验能力；按 Being 选择回到本地 Qwen，以相同文稿、`--target-rate 0` 生成自然语速对照样本 `Document/research/qwen-podcast-natural/S01.wav`。
- **验证**：Qwen 样本 27.8 秒、3 句；词级对齐生成 115 个节点，ASR 覆盖率 100%。音色与播客感仍待 Being 试听，不以 ASR 结果代替价值验收。
- **只读自审**：本轮仅同步技能说明、操作文档与验收记录，未改代码、设计或数据契约，无阻塞问题。

## 下一步

推进至 `S5`，由 Being 试听 Qwen 同稿自然语速样本；未通过前不修改 Qwen 默认参数。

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
