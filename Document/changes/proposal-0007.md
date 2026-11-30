# Type-A 变更提案：proposal-0007 -- Colab CLI 执行链与 IndexTTS-2.5 第二音色引擎

## 变更元信息

- **提案编号**：`proposal-0007`
- **地板分类**：`Type-A`（新增云端 TTS 执行方式与用户级 skill 能力）
- **触发来源**：Being 要求调研官方 Colab CLI、更新 `colab-executor`，实测更好的声音克隆模型，并在可行时为 `being-tts` 增加一种合成方式。
- **受影响文档**：`Document/architecture.md`、`Document/episode-workflow.md`；用户级 `colab-executor/SKILL.md`、`being-tts/SKILL.md`。

## 调研结论与范围

1. 官方工具为 [`googlecolab/google-colab-cli`](https://github.com/googlecolab/google-colab-cli)，本机已通过 `uvx` 隔离运行 `0.8.0`。它支持命名会话、GPU 分配、远程 Python 执行、文件上传下载、日志和用量查询。官方 README 仍声明只支持 Linux/macOS，因此 Windows 只做实际能力验证，不宣称完整受支持；保留 opencli 浏览器路径作为回退。
2. CLI 使用独立 OAuth2/ADC 认证，不能复用 Colab 网页登录态。本轮先通过 OAuth2 完成授权，不安装全局依赖、不修改系统配置；执行命令优先使用 `uvx --from google-colab-cli colab`。
3. 首轮实测选择官方 [`IndexTTS-2.5`](https://github.com/index-tts/index-tts)：单段参考音频零样本克隆，支持中文、中英混读、情绪和 `duration_factor` 语速控制。其官方 CV3-Eval 表中中文音色相似度为 `77.10`（RL 为 `77.92`），高于 Qwen3-TTS 的 `73.02`；该数据只说明候选价值，Being 的实际音色仍以本次同参考音频样本试听为准。
4. 模型使用 bilibili Model Use License Agreement，不是 Apache/MIT；个人播客使用不在其大规模商用额外授权门槛内，但 skill 文档必须明确许可证与使用限制。

## 实施方案

1. **升级 `colab-executor`**：改为「官方 CLI 优先、opencli 回退」双通道；任务包增加 CLI 可执行入口，复用现有 job_id、源码 SHA-256、防重复执行、产物清单和下载包校验。CLI 通道不调用浏览器下载 API，而用 `colab download` 取回 ZIP。
2. **真实小闭环**：授权后先查询用量和现有会话，再用独立命名会话执行 CPU/GPU 探针，验证实际 CUDA 张量计算、产物下载和哈希校验；不碰用户已有会话。
3. **IndexTTS-2.5 试样**：使用 `being-tts/assets/ref_being.wav`，生成一段含中文、英文和数字的播客口播 WAV。预计首次依赖安装与模型下载约 15--30 分钟，之后合成数分钟；优先申请 T4，实际余额、费率与 GPU 以 `colab usage/status` 为准，无法分配时停止并报告，不自动升配或购买额度。
4. **条件式扩展 `being-tts`**：只有样本成功下载、音频可解码、时长/峰值/非静音检查通过且 ASR 原文覆盖率达到现有 `>=90%` 标准，才新增可选的 IndexTTS Colab 引擎。保留 Qwen3-TTS 默认行为与现有命令兼容，不直接替换默认模型；音色是否「更好」由 Being 试听最终判断。
5. **项目同步**：若引擎落地，仅在项目文档补充可选命令与云端参考音频上传提示，不改变现有单集数据契约、默认生产链和前端。

## 验收与回归

- `python C:/Users/PC/.agents/skills/colab-executor/scripts/test_jobs.py`。
- CLI 真实小任务与 IndexTTS 样本均完成执行回执、ZIP 本地下载和 SHA-256 校验。
- 样本由本地音频库解码验证，并用现有 `being-tts/scripts/verify.py` 做转写覆盖率检查；主观音色由 Being 试听。
- `node --test SourceCode/pipeline/test/pipeline.test.mjs`。
- `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`。
- `node SourceCode/pipeline/generate-demo.mjs && node SourceCode/pipeline/sync-site.mjs && node --test SourceCode/pipeline/test/pipeline.test.mjs`。

## 代码审查

- `colab-executor` 保持原浏览器通道，新增 `cli.py` 仅以 `download=False` 复用原包装器；本地 9 项自检通过，真实 CLI T4 探针的 CUDA 结果、执行回执、ZIP 下载和 SHA-256 均通过。Windows 的 UTF-8、Git Bash 路径转换与 SSH 限制已写入 skill。
- `being-tts` 新增独立 `clone_indextts_colab.py`，未改动默认 `clone.py`。仅上传结构化文稿、指定参考音频和公共处理函数；远端校验参考音频 SHA-256，产物经 `verify_result.py` 校验后落盘。已有会话不停止，本次创建的会话在成功或异常时停止，`--keep-session` 可显式保留。
- 新入口真实任务 `colab-b71c9f2b45d8489a` 完成 3 句、30.859 秒合成，173.106 秒；`align.py` 生成 86 个词级节点，`verify.py` 的 small 模型覆盖率为 100%。音频可解码、22.05 kHz 单声道、RMS 0.165563、峰值 0.848389。主观音色不作代答，试听文件为 `Document/research/being-indextts-2.5-sample.wav`。
- 项目 17 项管线测试、演示数据生成与同步、TypeScript 检查和生产构建全部通过；未改变前端、数据契约或默认生产模型。
- 资源收尾：CLI T4 已停止，余额由 1024.01 变为 1022.30 CCU；停止后费率 1.32/hr、2 个活动分配均来自保留的浏览器会话，不由本 CLI 任务继续消耗。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: proposal 存在（Type-A 必需）
    run: node -e "const fs=require('fs');process.exit(fs.existsSync('Document/changes/proposal-0007.md')?0:1)"
  - id: regression
    desc: skill 自检、真实 Colab 验证、项目回归与构建通过
    run: python C:/Users/PC/.agents/skills/colab-executor/scripts/test_jobs.py && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 本变更已完成只读代码审查且无阻塞问题
    run: node -e "const fs=require('fs');process.exit(/^review-verdict:\s*pass/m.test(fs.readFileSync('Document/changes/proposal-0007.md','utf8'))?0:1)"
  - id: committed
    desc: 改动已提交/留痕
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 请对 Type-A 变更提案（Document/changes/proposal-0007.md）做决策（工具不代答）。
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
    status: APPROVED
    choice: APPROVED
    note: ""
    by: machine
  archive-completed:
    status: pending
    choice: ""
    note: ""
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
    note: "warning: in the working copy of 'Document/changes/proposal-0007.md', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准并立即实施
    by: user
    choice_text: 批准并立即实施
```

<!-- END_BWF_STATE -->
