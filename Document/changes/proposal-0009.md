# proposal-0009 音乐歌词逐行打轴

## 变更范围

Type-B。扩展 [同情绪音乐的歌词舞台](../design-note.md)。

- 用实际播放的录音逐行标注起止时间。片头、间奏和片尾按原录音时间保留。
- 播放音乐时高亮当前唱词并自动滚动跟随。拖动进度条和单曲循环后按新的播放时间定位；手动滚动可暂停跟随，有入口回到当前唱词。
- 歌词时间轴随曲目数据发布，旧曲目尚无时间轴时继续显示静态歌词。首集以目前仓库里的《乐观那一步》录音和对应歌词为准。

## 验收方式

在窄屏与桌面播放首集录音，检查逐行高亮、手动滚动、跳转和循环前后的定位。核对时间轴与录音、歌词顺序一致，验证无时间轴及无可播放录音的回退，执行相关管线测试和生产构建。

## 代码审查

- [首集时间轴](../../SourceCode/episodes/ep-01-small-foothold/assets/theme-song-timeline.json) 基于现有录音的语音识别时间点与对应版本的 32 行歌词。已核对顺序、区间边界，以及录音源文件、单集分发文件和本地预览文件的 SHA-256。
- [站点同步](../../SourceCode/pipeline/sync-site.mjs) 校验歌词、时间轴和录音的一致性，校验失败时回退到静态歌词。定向测试覆盖音频替换、行数不符、区间重叠、越界和缺少音频。
- Edge 生产预览实测 320×568、390×844 和 1280×900。检查播放跨行、跳转、间奏留白、手动滚动、回到当前歌词、结尾循环至片头，以及无时间轴、无音频时的回退。已阅读窄屏和桌面截图，确认歌词高亮、工具栏和播放器布局。
- 合并定稿换歌后，从 Suno 候选 2 完整回环录音并重对齐 32 行歌词。首两句、片尾和新录音的校验和已复核，发布包使用这一录音及对应时间轴。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0009.md')"
  - id: regression
    desc: 管线测试、类型检查和生产构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict: pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0009.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否按本提案实现音乐歌词逐行跟随？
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
    note: "warning: in the working copy of '.b_workflow/reports/S6-change-report.md', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: ""
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
