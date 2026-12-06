# proposal-0012 取消专栏拆分，改为单一节目目录

## 变更范围

Type-B。调整 [左侧节目单与专栏筛选](../design-note.md) 及对应数据与管线约定，启动阶段不再区分「人机之间」与「技术之思」，收拢为单一节目目录；同时保留 `columns.json` 配置口子，后续节目增多时填入 2 个及以上专栏即可自动恢复多专栏筛选。

- **配置与数据**：将 `SourceCode/config/columns.json` 置为空数组 `[]`；将 `SourceCode/episodes/ep-01-small-foothold/episode.json` 的 `column` 清空为 `""`；更新 `SourceCode/pipeline/generate-demo.mjs` 去掉示例双专栏依赖与「感谢收听技术之思」口播尾句。
- **生产管线**：更新 `SourceCode/pipeline/pull-feishu.mjs`、`SourceCode/pipeline/prepare-script.mjs` 与 `SourceCode/pipeline/sync-site.mjs`，兼容 `columns.json` 为空数组：`--column` 变为完全可选，空配置下默认写入 `column: ""`（若传 `--column` 则提示未启用多专栏并忽略）；`columns.json` 非空时保留原有默认取首项与合法性校验逻辑。
- **前端展示**：
  - `SourceCode/web/src/components/EpisodeListPanel.tsx`：仅当 `columns.length > 1` 时渲染专栏筛选标签栏及单集条目中的专栏标签；单目录模式下隐藏筛选栏，顶部保留 `PROGRAMS` 与 `{N} EP`，单集条目元信息精简为 `EP XX · MM:SS`，空列表文案为「暂时还没有已发布单集。」。
  - `SourceCode/web/src/pages/RadioWorkspacePage.tsx`：仅当 `columns.length > 1` 时启用专栏过滤与主舞台单集元信息中的专栏名展示；历史路径 `/column/:columnId` 兼容直接展示全部单集，不出现空列表。
  - `SourceCode/web/index.html`：将 meta description 中「聚焦 AI 时代的人机之间与技术之思。」更新为「聚焦 AI 时代的思考与工程实践。」。
- **测试与文档**：更新 `SourceCode/pipeline/test/pipeline.test.mjs`（补充空 `columns.json` / 空 `column` 单测）、`SourceCode/web/e2e/player-mobile.spec.ts`（断言单目录模式下不展示专栏筛选栏且手机端布局与交互正常）；同步更新 `Document/design-note.md`、`Document/architecture.md`、`Document/episode-workflow.md` 与 `AGENTS.md`。

## 验收方式

- 桌面端左栏与手机端节目单抽屉均无「全部 / 人机之间 / 技术之思」筛选栏，直接呈现单一节目列表，列表条目与主舞台头部均不显示旧专栏标签。
- 同步站点后 `catalog.json` 中 `columns` 为 `[]`，`ep-01-small-foothold` 正常加载播放；访问历史路径 `/column/human-society` 仍正常展示全部单集。
- 管线脚本在 `columns.json` 为 `[]` 时不因缺少默认专栏报错；运行 Playwright E2E、管线单测、TypeScript 类型检查与生产构建全部通过，并截图视觉自检。

## Agent 自检

- 分类：Type-B；涉及已锁定设计 `Document/design-note.md` 中左栏专栏筛选规范调整。
- 文档：批准实施后同步更新 `Document/design-note.md`、`Document/architecture.md`、`Document/episode-workflow.md` 与 `AGENTS.md`，并在归档时同步 `Document/archive/INDEX.md`。
- 契约：保留 `columns` 数组与 `episode.column` 字符串字段（均兼容为空），不破坏既有播放、音频、字幕与 `/column/:columnId` 路由兼容。
- 打包：不新增依赖、不改变构建命令与 Cloudflare Pages 产物形态。

## 代码审查

- 管线脚本已通过共享辅助函数 `resolveEpisodeColumn()` 统一处理空 `columns.json` 与多专栏校验，无重复校验逻辑；`sync-site.mjs` 与 `generate-demo.mjs` 兼容空 `column` 且未生成示例残留目录。
- 前端仅在 `columns.length > 1` 时渲染 `专栏筛选` tab 栏与专栏标签；单目录模式下隐藏筛选栏与旧专栏名称，`/column/:columnId` 历史路由兼容回落显示全部单集。
- `pipeline.test.mjs`（21/21）、`tsc --noEmit`、`vite build` 与 Playwright Chrome E2E（3/3）均已通过，且桌面端与手机端抽屉截图均已读取验证，无残留筛选栏或布局异常。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0012.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict: pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0012.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否按本提案取消「人机之间 / 技术之思」专栏拆分，改为单一节目目录？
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
    status: ARCHIVED
    choice: ARCHIVED
    note: ""
    by: machine
  archive-completed:
    status: pass
    choice: archived
    note: 已归档到 Document\archive\proposal-0012-20261206-merged.md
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
