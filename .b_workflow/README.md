# BWorkflow Runtime

这是 BWorkflow 的**参考运行时**：一组脚本，用来维护项目 `.b_workflow/` 目录内的状态机与阶段报告。

- 技术栈：**Node.js（≥18）** + [`js-yaml`](https://www.npmjs.com/package/js-yaml)（唯一依赖，用于可靠解析/生成 YAML）。
- 安装时会自动安装 `js-yaml`，无需手动处理。

## 定位

- **规则层**：仍在 BWorkflow 仓库的 `rules/` 中，本目录只是规则的一种消费侧实现。
- **Coding Agent 调用**：Coding Agent 可直接创建 / 编辑 `.b_workflow/reports/` 下的报告文件正文；但 `.b_workflow/state.yaml` 与报告末尾的 `verify / human_verify / result` 机器块仍由 `bwf.js` 独占维护，Coding Agent 只通过 `node .b_workflow/bin/bwf.js` 调用。
- **人通过对话感知状态**：用户不需要打开 `.b_workflow/state.yaml`，而是在 Coding Agent 会话里用自然语言问“现在到哪了”。

## 安装到目标项目

```bash
# 从 BWorkflow 仓库复制 runtime/ 到目标项目
cp -r /path/to/BWorkflow/runtime .b_workflow
# 或只复制 bin/ 与 package.json，然后安装
mkdir -p .b_workflow
cp -r /path/to/BWorkflow/runtime/* .b_workflow/
cd .b_workflow && npm install
```

推荐把 `.b_workflow/bin/bwf.js` 加入 PATH，或在 Coding Agent 中始终使用完整路径：

```text
node .b_workflow/bin/bwf.js status
```

## 项目侧约定

目标项目根目录会出现：

```text
my-project/
├── .b_workflow/
│   ├── state.yaml              # 机器维护的状态（勿手动改）
│   ├── reports/                # 各阶段报告
│   │   ├── S0-grade-report.md
│   │   ├── S2-design-report.md
│   │   └── ...
│   └── bin/
│       └── bwf.js              # 本运行时脚本
├── bworkflow.yaml              # 项目事实：verify 命令等（用户可编辑）
└── ...
```

## 命令

```bash
node .b_workflow/bin/bwf.js init [project-name]   # 初始化
node .b_workflow/bin/bwf.js status                # 当前阶段与阻塞项
node .b_workflow/bin/bwf.js verify <stage>        # 跑 [M-cmd] verify
node .b_workflow/bin/bwf.js result <stage> <id> <choice> [note]  # 记录人选择
node .b_workflow/bin/bwf.js transition <stage>    # 推进阶段
node .b_workflow/bin/bwf.js guard <stage>         # 检查前置门禁
node .b_workflow/bin/bwf.js validate              # 校验格式
```

## 状态文件 schema

```yaml
version: "1.0.0"
project:
  name: "MyProject"
  mode: null          # full | lightweight，S0 后由人选择填入
  initialized_at: "2026-07-01T10:00:00Z"
current_stage: S0
stage_history:
  - stage: S0
    entered_at: "2026-07-01T10:00:00Z"
```

## 报告文件 schema

每份报告末尾固定一个由 HTML 注释包裹的 YAML 机器块，包含三个顶层 key：

```markdown
<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: report-exists
    desc: "报告存在"
    run: "test -f .b_workflow/reports/S0-grade-report.md"

human_verify:
  - id: mode-chosen
    ask: "请选择模式"
    options:
      - { choice: "完整模式", status: pass }
      - { choice: "轻量模式", status: pass }

result:
  report-exists:
    status: pass
    choice: "passed"
    note: ""
    by: machine
  mode-chosen:
    status: pending
    choice: ""
    note: ""
    by: ""
```

<!-- END_BWF_STATE -->
```

- `verify`：机器命令（[M-cmd]）。
- `human_verify`：需要人确认或决策的项（[V]/[H]）。
- `result`：人与机器回报后的落点。

> `notice` 已不再是机器块：Agent 自检结论（readiness / 实现状态 / 文档同步等）写入报告正文「Agent 自检」小节，人只读、不参与门禁。

## 设计原则

1. **脚本独占写权限**：Coding Agent skill 只调用脚本，不直接 `Write` 或 `Edit` `.b_workflow/` 内文件。
2. **退出码 0 即过**：`verify` 命令的通过标准就是退出码，脚本不解读输出。
3. **Windows 经 cmd.exe 执行**：`verify` 命令在 Windows 下由 `cmd.exe` 运行；`bworkflow.yaml` 覆盖命令中的**可执行文件路径须用反斜杠**（如 `.venv\Scripts\python.exe`），正斜杠路径不可执行。以 `python scripts/x.py` 形式调用时，参数路径的正斜杠不受影响。
3. **[H] 项必须 `by: user`**：硬 gate 的 `result` 只有 `by` 以 `user` 开头才视为有效 pass。
4. **跨阶段门禁读 result**：`guard` 与 `transition` 只读上游报告的 `result` 块，不认文件存在性。

## 与 skill 的关系

`skills/` 中的每个 skill 是 Coding Agent 的提示词契约；`runtime/` 是这些 skill 在目标项目里实际落地状态管理时使用的脚本层。二者通过 `.b_workflow/` 目录和 `bworkflow.yaml` 连接。
