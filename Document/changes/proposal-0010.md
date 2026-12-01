# proposal-0010 文稿段落缩进修正与电波 favicon

## 变更范围

Type-B。修正连续文稿的段落缩进，并调整 [品牌 favicon](../design-note.md) 的锁定设计。

- 根因：前端将 `continuesPrevious` 段落作为独立 `<p>` 渲染，却只对非延续段设置首行缩进，导致原稿中相邻单行段落及末段没有缩进。
- 所有可见文稿段落统一使用 `2em` 首行缩进，仅保留延续段较小的段前距；不改变原稿、时间轴和逐句跳播行为。
- favicon 保留 `#0B0D12` 深色圆角底，删除字母 B 路径，以现有品牌底部电磁波为母体，将银白电波放大居中并加粗到小尺寸可辨识的描边；不改动页面中的主品牌 LOGO。

## 验收方式

- 检查首段、中间段、相邻单行段和最后一段均缩进两个汉字，段内标点无额外间隙。
- 执行管线测试、TypeScript 检查和生产构建。
- 在浏览器实际查看 favicon，确认不显示字母 B，16px 小尺寸下电波仍清楚可辨。

## Agent 自检

- 分类：Type-B；favicon 变更涉及已锁定的品牌设计，段落缩进为同提案内修复。
- 文档：设计说明随本提案归档同步；变更日志已记录。
- 契约：不修改原稿、时间轴、音频、数据结构和播放行为。
- 打包：构建命令与平台范围不变，favicon 及版本参数随站点构建发布。

## 代码审查

- 所有可见文稿段落统一设置 `2em` 首行缩进，`continuesPrevious` 只控制段前距，不再影响缩进。
- favicon 仅保留深色圆角底与单条银白电波路径，无字母 B；主品牌 LOGO 未改动。图标地址增加 `v=2`，避免继续读取旧缓存。
- Chrome 实际预览确认最后一段和相邻单行段均有缩进，标签页显示电波图标。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0010.md')"
  - id: regression
    desc: 管线测试、类型检查和生产构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict: pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0010.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否按本提案修复全部段落缩进并启用纯电波 favicon？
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
    note: "warning: in the working copy of '.b_workflow/state.yaml', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: ""
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
