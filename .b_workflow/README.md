# BWorkflow Runtime (v3.0.0)

这是 BWorkflow 的**参考运行时**：单文件脚本 `bin/bwf.js`，用来维护项目 `.b_workflow/` 目录内的状态机、阶段报告机器块与外环架构体检节拍。

- 技术栈：**Node.js（≥18）** + [`js-yaml`](https://www.npmjs.com/package/js-yaml)（唯一依赖，用于可靠解析/生成 YAML）。
- 安装时在 `.b_workflow/` 内执行 `npm install` 拉取 `js-yaml`。

## 定位

- **规则层**：权威规则在 BWorkflow 仓库的 `rules/`；本目录是规则的确定性消费侧实现。
- **Coding Agent 调用**：Agent 可直接创建 / 编辑 `.b_workflow/reports/` 下的报告正文；但 `.b_workflow/state.yaml` 与报告末尾的 `verify / human_verify / result` 机器块由 `bwf.js` 独占维护，只通过 `node .b_workflow/bin/bwf.js` 读写。
- **人通过对话感知状态**：用户不需要打开 `.b_workflow/state.yaml`，在 Coding Agent 对话里自然询问「现在到哪了」即可。

## 安装到目标项目

```bash
cp -r /path/to/BWorkflow/runtime .b_workflow
( cd .b_workflow && npm install )
node .b_workflow/bin/bwf.js init
```

完整项目级部署步骤（含 `.agents/skills/` 与 `AGENTS.md`）见 `reference/部署指南-项目级.md`。

## 项目侧约定

```text
my-project/
├── .agents/skills/             # 9 个阶段/外环 skill + BWF_BASE.md
├── AGENTS.md                   # 项目记忆文件（含 BWorkflow 激活片段）
├── .b_workflow/
│   ├── state.yaml              # 机器维护的状态与外环体检节拍（勿手动改）
│   ├── reports/                # 各阶段与 SH 体检报告
│   └── bin/
│       └── bwf.js              # 本运行时脚本
├── bworkflow.yaml              # 项目事实：分层测试、结构门禁与体检阈值（可编辑）
└── Document/
    ├── changes/                # 活跃 proposal
    └── archive/                # 已归档 proposal + INDEX.md（设计文档历史由 Git 追溯）
```

## 命令

```bash
node .b_workflow/bin/bwf.js init [project-name]                  # 初始化 .b_workflow/ 与 bworkflow.yaml
node .b_workflow/bin/bwf.js status                               # 当前阶段、阻塞项、外环体检节拍
node .b_workflow/bin/bwf.js verify <stage|proposal-path>         # 跑 [M-cmd] verify
node .b_workflow/bin/bwf.js result <stage|proposal-path> <id> <choice-id> [note]  # 记录人选择
node .b_workflow/bin/bwf.js transition <stage>                   # 推进阶段（S0–S6 / SL / SH）
node .b_workflow/bin/bwf.js guard <stage>                        # 检查前置门禁
node .b_workflow/bin/bwf.js archive <proposal-path> [--type <Type>] [--summary "<一句话变更>"]
node .b_workflow/bin/bwf.js health <status|tick|done|snooze|enable|disable> [arg]
node .b_workflow/bin/bwf.js validate                             # 校验状态与报告格式
```

## 状态文件 schema（v3.0.0）

```yaml
version: "3.0.0"
project:
  name: "MyProject"
  mode: null          # full | lightweight，S0 后由人选择填入
  initialized_at: "2026-12-14T10:00:00Z"
current_stage: S0
stage_history:
  - stage: S0
    entered_at: "2026-12-14T10:00:00Z"
health:
  enabled: auto       # auto（full 自动开 / lightweight 自动关）| true | false
  changes_since_check: 0
  total_changes: 0    # 累计变更次数（health done 不清零）
  checks_completed: 0 # 累计完成体检次数
  last_check_at: null
  first_change_at: null
  snoozed_until_changes: 0
```

> 向下兼容：2.x 存量项目的 `state.yaml` 与 `bworkflow.yaml` 缺失 `health` 或新字段时，runtime 自动按默认值运行，无需手工迁移。

## 报告文件 schema

每份报告末尾固定一个由 HTML 注释包裹的 YAML 机器块，包含 `verify / human_verify / result` 三个顶层键：

```markdown
<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: research-present
    desc: "输入资料目录存在且非空"
    run: "bworkflow-exists --nonempty Document/research"

human_verify:
  - id: mode-chosen
    ask: "请选定模式（硬 gate，工具不代选）。"
    options:
      - { id: mode-light, choice: "轻量模式（推荐）", status: pass }
      - { id: mode-full,  choice: "完整模式",        status: pass }

result:
  research-present: { status: pending, choice: "", note: "", by: machine }
  mode-chosen:      { status: pending, choice: "", note: "", by: "" }
```

<!-- END_BWF_STATE -->
```

跨平台内置命令占位（由 `bwf.js` 原生执行，零 POSIX 壳层依赖，Windows / macOS / Linux 通用）：

- `bworkflow-exists [--nonempty] <path-or-glob>` → 校验文件存在、目录非空或通配匹配。
- `bworkflow-match <regex> <file>` → 原生正则匹配文件正文。
- `bworkflow-git-clean` → 校验业务工作区已提交（忽略 `state.yaml` 与当前目标报告，失败输出具体脏路径；无 git 时按 `degrade_if_no_git` 降级）。
- `bworkflow-arch-gates` → 解析 `verify.S4['arch-gates']`；留空/未配置时自动跳过并标 `pass`。
- `bworkflow-full-tests` → 解析 `verify.S4.tests`（默认回退 `npm test`）。
- `bworkflow-acceptance` → 解析 `verify.S5['acceptance-scenarios-passed']`（默认回退 `npm run smoke`）。
- （兼容保留 `bworkflow-review-pass [file]`，3.0 主模板不再使用形式主义暗号哨兵。）

## 设计原则

1. **脚本独占写权限**：Coding Agent 只通过 `bwf.js` 修改 `state.yaml` 与机器块，不直接手工编辑。
2. **退出码 0 即过**：`verify` 命令的通过标准就是退出码，脚本不解读输出。
3. **Windows 经 cmd.exe 执行**：`bworkflow.yaml` 覆盖命令中的**可执行文件路径须用反斜杠**（如 `.venv\Scripts\python.exe`），正斜杠路径不可执行；以 `python scripts/x.py` 调用时参数路径正斜杠无碍。
4. **[H] 项必须 `by: user`**：硬 gate 的 `result` 只有 `by` 以 `user` 开头才视为有效 pass。
5. **跨阶段门禁读 result**：`guard` 与 `transition` 只读上游报告的 `result` 块，不认文件存在性。
