# proposal-0011 小屏播放控件单行紧凑布局

## 变更范围

Type-B。调整 [手机竖屏播放控件](../design-note.md) 的响应式布局。

- 小屏播放主按钮仅显示图标并保留动态无障碍名称；音乐入口在极窄屏只显示图标，较宽手机显示「音乐」，桌面继续显示完整文案与曲名。
- 缩小手机端控件高度、间距和底部留白，朗读与音乐两种状态的操作按钮均保持单行；桌面布局不变。
- 保留后退、播放、快进、声道切换、倍速或循环、静音等现有功能，不修改播放器状态契约。
- 新增 Playwright 端到端测试，使用本机 Chrome 验证 320×844 与 390×844 视口。

## 验收方式

- 两种小屏尺寸、朗读与音乐两种状态下，主要操作按钮均处于同一行，无页面横向溢出。
- 播放、音乐切换和静音等真实点击行为正常，图标按钮具有可访问名称。
- 保存测试截图并检查视觉结果；执行管线测试、TypeScript 检查和生产构建。

## Agent 自检

- 分类：Type-B；小屏由可换行改为单行紧凑布局，涉及已锁定的移动端设计。
- 文档：设计说明随本提案归档同步；验证命令与变更日志已记录。
- 契约：不修改音频、播放进度、声道状态与数据契约，图标按钮均保留可访问名称。
- 打包：新增项目级 `@playwright/test` 开发依赖和 `test:e2e` 命令，测试截图输出到 `.tmp/`，不进入发布包。

## 代码审查

- 小屏操作区禁止换行，播放键使用图标与动态 `aria-label`；音乐文案按 360px、桌面宽度逐级恢复，控件保持固定尺寸避免被压缩。
- 顶部进度与时间布局不变，仅降低手机端操作区间距和底部留白；`lg` 桌面尺寸与完整文案保持原样。
- Playwright 使用真实 Chrome 覆盖 320px、390px 的朗读和音乐状态，检查六个操作控件同行、播放器高度不超过 100px、无横向溢出，并实际点击播放、暂停、静音、音乐及朗读切换。
- 四张 E2E 截图均已读取检查，320px 极窄屏与音乐双态分段控件均无溢出或遮挡。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0011.md')"
  - id: regression
    desc: 小屏端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict: pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0011.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否按本提案实施小屏单行播放控件与 Playwright 端到端验证？
    options:
      - id: pa-approve
        choice: 批准并实施
        status: pass
      - id: pa-revise
        choice: 修改提案
        status: fail
      - id: pa-reject
        choice: 暂不处理
        status: fail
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
    note: "warning: in the working copy of 'Document/changes/proposal-0011.md', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: ""
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
