# proposal-0029 生产管线内置广播级口播人声母带链（Type-B）

## 背景与根因

在 EP01--EP06 与 EP08 的实际生产与听感复核中，发现 `being-tts`（`Qwen3-TTS`）逐句合成干声在直接送入 `mix-episode.mjs` 混音时，存在两类结构性响度缺陷：

1. **长句单点尖峰拖垮整句响度**：`clone.py` 默认关闭 `--soft-limit` 时采用纯线性峰值缩放；只要长句中任意一个爆破音尖峰触及 `0.95`（`-0.4 dBFS`），整句便被拉低 `3--5 dB`（如 EP08 原始长句跌至 `-20.5 LUFS`，而短句与补丁句在 `-15.1 ~ -15.8 LUFS`，句间跨度高达 `5.4 dB`）。
2. **长句多子段拼接前未对齐响度**：超过 32 字的长句经 `split_tts_parts` 拆分独立推理后直接拼接，各子段因采样波动可出现 `4.6--9.7 dB` 的同句内音量断层（如 EP08 `S02:05`、`S04:06`、`S04:08`）。
3. **一次性临时后处理不可复用且易引发抽风**：短窗单频段自动增益（AGC）+ 噪声门容易导致呼吸抽吸、胸声爆冲与整集过响，且直接覆写 `tts/S*.wav` 具有破坏性，难以复跑与微调。

EP08 专项修复中已验证「子段对齐 + 静音谷温和意群均衡 + K-Weighted 光学压缩 + 透明前瞻限幅 + 逐句 LUFS 锁定」四级广播人声母带方案（成品实测 `I = -16.5 LUFS`、`LRA = 2.4 LU`、`True Peak = -3.3 dBFS`，精准对齐 EP07 `-16.3 LUFS` 与 EP03 `-16.8 LUFS` 标杆）。本提案将该能力正式沉淀为 BeingPodcast 生产管线的默认非破坏性标准环节。

---

## 变更范围与架构设计

### 1. 通用 WAV 读写增强（`SourceCode/pipeline/lib/wav-utils.mjs`）

- 新增 `readPcm16MonoWav(filePath)`：按 RIFF chunk 顺序规范解析 PCM 16-bit WAV（兼容 `LIST` / `JUNK` 等元数据块，多声道自动下混单声道），返回 `{ sampleRate, samples: Float32Array, numChannels }`。
- 增强 `writePcmWav(filePath, samplesFloat32, sampleRate)`：写入前自动 `mkdirSync(path.dirname(filePath), { recursive: true })`，保持原有导出签名与默认参数 100% 向后兼容。

### 2. 新增零外部依赖纯 DSP 人声母带模块（`SourceCode/pipeline/lib/voice-master.mjs`）

采用纯 Node.js ESM + `Float64` 内部精度，自适应任意采样率（16 / 22.05 / 24 / 44.1 / 48 kHz），对每场 `S*.wav` 严格按 `S*.meta.json` 句级边界逐句处理，**保证输出采样长度与句级/词级时间戳 100% 逐样本一致**，且保留句间原始静音不截断尾韵：

- **Stage 1（清洁与胸声保护）**：去直流偏置 + 65 Hz 零相位前向/反向高通滤波（消除次声闷响，完整保留 Being 85--250 Hz 胸声温度）。
- **Stage 2（子段边界响度对齐）**：识别 `clone.py` 拼接留下的数字静音缝（`|x| < 1e-5` 持续 `>= 28 ms`），按 ITU-R BS.1770 相对门控 K-Weighted Active LUFS 将各独立推理子段对齐至目标值（单段增益安全钳位 `[-5.0, +6.5] dB`），在静音缝中心 70 ms 余弦平滑过渡。
- **Stage 3（静音谷温和意群均衡）**：在各子段内仅于自然停顿静音谷（`>= 55 ms`）切分意群（每段 `>= 0.65 s`，跳过纯静音段防抬底噪）；保留 `±0.6 dB` 死区与句尾 `-0.3 dB` 自然落势，超出死区温和拉回 `85%`（钳位 `[-4.5, +6.5] dB`），仅在静音谷最安静处做 110 ms 余弦平滑，零字中增益抽搐。
- **Stage 4（光学式慢速 RMS 压缩 + 透明前瞻峰值限幅 + 句级 LUFS 锁定）**：
  - K-Weighted 侧链光学式平滑 RMS 压缩（`thresh = -17.5 dB`、`ratio = 2.3:1`、`knee = 6.0 dB`、`rmsWin = 65 ms`、`attack = 28 ms`、`release = 220 ms`），无感收服偶发重音尖峰；
  - 5 ms 前瞻、65 ms 释放的透明砖墙峰值限幅器（默认上限 `-1.0 dBFS` = `0.89125`），杜绝 `tanh` 谐波削波失真并留足混音总线余量；
  - 2 轮闭环迭代锁定单句相对门控响度至默认 **`-15.6 LUFS`**（等效全站 active LUFS `-16.3 LUFS`，完美衔接 `intro.wav` `-15.8 LUFS`、`outro.wav` `-17.1 LUFS` 与 EP03/EP07）；句首尾施以 5 ms 微淡变防爆音。
- **边界容错**：空音频、极短片段（`< 50 ms`）、纯静音句（RMS `< 1e-4`）或越界区间自动透传，绝不产生 `NaN` / `Infinity` 或抬起底噪。

### 3. 非破坏性接入 `SourceCode/pipeline/mix-episode.mjs`

- **默认开启、绝不覆写原始干声**：在 FFmpeg 混音前，读取 `tts/S*.wav` 与 `tts/S*.meta.json`，经 `masterSceneWav()` 生成临时母带 WAV（落于 `os.tmpdir()` 独立目录）送入 `[voice_raw]` 混音，并在 `finally` 中自动清理临时文件。原始 `tts/S*.wav` 始终保持一手干净状态，反复运行 `mix-episode.mjs` 绝对幂等、永不发生二次叠加压缩。
- **参数优先级与逃生舱**：新增 `resolveVoiceMasterOptions(args, epMixOptions)`，优先级为 `CLI > episode.json mixOptions > 默认值`：
  - 默认：`{ enabled: true, targetLufs: -15.6, ceilingDbfs: -1.0 }`；
  - CLI 支持 `--no-voice-master`、`--voice-lufs <num>`；
  - `episode.json` 可选 `mixOptions.voiceMaster`（布尔）与 `mixOptions.voiceTargetLufs`（数值），完全向后兼容既有单集。
- **可观测日志**：混音前打印人声母带收敛摘要（场数、句数、处理前后句级 LUFS 区间、目标值与峰值上限）；`--dry-run` 跳过临时文件写入与 FFmpeg 调用。
- **EP08 干声归位验证**：将 EP08 的 `tts/S01~S04.wav` 恢复回未处理原始备份 `.tmp/ep08-tts-prelevel-backup/`，再用新版 `mix-episode.mjs --slug ep-08-unnamed-mental-cyber` 一键直出 `dist/audio.mp3`，以 EBU R128 实测确认指标与专项验收版一致，同时消除 EP08 未来重混二次压缩隐患。

### 4. 文档与测试同步

- **`Document/architecture.md`**（第 3 节「音频混音链」）：补充混音前非破坏性广播级人声母带链契约、默认目标响度与 `--no-voice-master` 逃生舱说明。
- **`Document/episode-workflow.md`**（第 5 步）与 **`AGENTS.md`**：简明同步 `mix-episode.mjs` 自动人声母带能力与参数。
- **`SourceCode/pipeline/test/pipeline.test.mjs`**：新增覆盖 `readPcm16MonoWav`、`voice-master.mjs`（子段断层拉齐、长句爆破尖峰防压低、静音与越界安全透传、逐样本等长、峰值上限 `<= -1.0 dBFS`、零 `NaN`）及 `resolveVoiceMasterOptions` 优先级的完整单元测试。

---

## 不改动范围

- 不修改前端 `SourceCode/web/` 任何源码、样式、数据契约或构建产物；
- 不修改全局用户级技能 `being-tts` 源码、不重跑 EP01--EP07 历史音频、不修改 `intro.wav` / `outro.wav`；
- 不触发线上部署（Cloudflare Pages），不执行未经单独指令的 `git commit` / `push`。

---

## 验收方式

1. `node --test SourceCode/pipeline/test/pipeline.test.mjs` 全量通过（含新增人声母带与配置解析单元测试）；
2. `pnpm --dir SourceCode/web exec tsc --noEmit` 通过（确保未引入任何外部破坏）；
3. 恢复 EP08 原始干声后执行 `node SourceCode/pipeline/mix-episode.mjs --slug ep-08-unnamed-mental-cyber`，FFmpeg EBU R128 实测 `dist/audio.mp3` 达到 `I ≈ -16.5 ± 0.3 LUFS`、`LRA <= 3.0 LU`、`True Peak <= -2.5 dBFS`，且 `tts/S01~S04.wav` 文件字节哈希在混音前后 100% 不变（验证非破坏性）；
4. 连续两次运行 `mix-episode.mjs --slug ep-08-unnamed-mental-cyber`，确认两次产物指标完全一致（验证幂等性）；
5. 变更 diff 完成只读代码审查并写入 `review-verdict: pass`。

## Agent 自检

- **地板分类**：`Type-B`（修改 `Document/architecture.md` 第 3 节音频混音链架构契约，不涉及 `design-note.md` 或前端展示层，无新外部依赖）。
- **契约与打包**：`episode.json`、`transcript.json`、`catalog.json` 数据结构完全向后兼容，仅在 `mixOptions` 增补可选配置项；构建与部署命令不变。

## 代码审查

只读复核本提案全部 7 处变更文件（新增 `SourceCode/pipeline/lib/voice-master.mjs`，修改 `SourceCode/pipeline/lib/wav-utils.mjs`、`SourceCode/pipeline/mix-episode.mjs`、`SourceCode/pipeline/test/pipeline.test.mjs`、`Document/architecture.md`、`Document/episode-workflow.md`、`AGENTS.md`）与 EP08 实测产物（`git diff --check` 无空白异常，未修改前端 `SourceCode/web/` 与历史单集 EP01--EP07）：

1. **WAV 编解码与边界安全**：`wav-utils.mjs` 新增 `readPcm16MonoWav()` 规范遍历字对齐 RIFF chunk（兼容 `LIST`/`JUNK` 扩展块），严格校验 16-bit PCM 格式并支持多声道下混；`writePcmWav()` 补齐父目录自动创建与精确 int16 钳位，100% 兼容既有单测与调用方。
2. **四级广播 DSP 与数值健壮性**：`voice-master.mjs` 纯 Float64 内部精度、零外部依赖、自适应采样率；Stage 2 统一居中 1-part 与 N-part 子段（经单测发现并消除 1-part 低响度句在 Stage 3 的钳位不对称）；`opticalCompress()` 阈值随 `targetLufs - 1.9` 动态联动；`lookaheadLimit()` 采用 O(n) 单调队列实现透明前瞻峰值限制；空片段、纯静音、越界或反转时间戳安全透传，句间原始样本完整保留、总采样数 100% 不变。
3. **非破坏性集成与资源清理**：`mix-episode.mjs` 将临时母带目录包裹在 `try / finally` 中确保混音成功或异常退出均清理临时目录，且 `process.exit(mixExitCode)` 位于 `finally` 之后执行，零临时文件泄漏；原始 `tts/S*.wav` 永不覆写，提供 `--no-voice-master` / `--voice-lufs` 与 `mixOptions` 逃生舱。
4. **回归与端到端实测**：
   - `node --test SourceCode/pipeline/test/pipeline.test.mjs`：**41/41 全部通过**；
   - `pnpm --dir SourceCode/web exec tsc --noEmit`：零错误通过；
   - EP08 原始干声（`ep08-tts-prelevel-backup`）归位至 `tts/S01~S04.wav` 后连续两次执行 `node SourceCode/pipeline/mix-episode.mjs --slug ep-08-unnamed-mental-cyber`：句级响度收敛 `[-19.8, -14.1] -> [-15.7, -15.6] LUFS`，4 个原始 `tts/S0*.wav` SHA-256 哈希前后 100% 不变，两次 `dist/audio.mp3` SHA-256 逐比特一致（`BF888C069A4C034E7D9D03C5E67E23A9A861A8C5A9D9932D6E27E56EF7267630`）；
   - FFmpeg EBU R128 实测成品 `I = -16.5 LUFS`、`LRA = 2.4 LU`、`True Peak = -3.3 dBFS`，抽听关键段落自然平稳、零抽风。
5. **非阻塞观察**：`readPcm16MonoWav()` 当前仅接受 16-bit PCM WAV（`being-tts` 全链固定格式），若未来接入 24-bit/float32 外部干声可按需扩展解码分支。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0029.md')"
  - id: regression
    desc: 管线单元测试与前端类型检查通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0029.md','utf8')) ? 0 : 1)\""
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0029（生产管线内置广播级口播人声母带链 Type-B）？
    options:
      - id: pa-approve
        choice: 批准，按方案落地并归档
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
    note: 已归档到 Document\archive\proposal-0029-20261222-merged.md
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
    note: Being 批准 proposal-0029 按方案落地并归档
    by: user
    choice_text: 批准，按方案落地并归档
```

<!-- END_BWF_STATE -->
