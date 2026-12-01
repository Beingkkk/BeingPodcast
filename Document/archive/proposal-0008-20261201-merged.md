# proposal-0008 手机布局、随滚动拉灯与关于入口

## 变更范围

Type-B。涉及锁定设计 [MH-1、MH-2 与 VS-1、VS-3](../design-note.md) 中的拉绳定位、移动端导航和关于弹层。

1. 手机端压缩顶部导航及封面区，让窄屏读者尽早看到播放控件和文稿入口。节目单继续通过抽屉打开，长标题自然换行，播放、音乐切换和搜索控件按宽度换行。关于弹层内容超出可用高度时在弹层内部滚动。
2. 拉绳固定在视口右侧。手机端锚定于顶部导航下方，桌面端锚定于主舞台右上，滚动文稿时可以随时够到。给拉绳独立的横向留白，避开标题、搜索、歌词切换和系统滚动条。保留点击、拖拽与键盘切换。
3. 关于弹层链接至 [个人主页](https://www.being.net.ai/)，复用个人主页「找到我」区的公开邮箱 `15196392867@163.com` 和公众号图片 `/images/wx-qr.jpg`。邮箱提供邮件链接，二维码直接展示，方便手机长按和桌面扫码。
4. 移除桌面侧栏、手机导航和「关于」中的 RSS 订阅入口。现有 `rss.xml` 继续由内容管线生成，以兼容已保存直链的客户端。

## 验收方式

在 320、390、768 和 1280 像素宽度下实际渲染，检查横向溢出和控制遮挡，并查看手机、桌面和关于弹层截图。滚动手机页面和桌面文稿，核对拉绳位置以及点击、触控拖动、键盘开关。验证节目单开关、音轨切换、主站和邮件链接、二维码加载，以及桌面侧栏、手机导航和「关于」均已移除 RSS 入口。执行相关管线测试、TypeScript 检查和生产构建。

## 代码审查

已检查导航、主舞台、拉绳和「关于」的改动。拉绳定位独立于文稿滚动，原有拖拽与键盘处理继续工作。三个界面入口均已移除订阅链接。构建后二维码与个人主页原图的 SHA-256 一致，预览版仍能读取现有 RSS 文件。

生产预览用 Edge 实测了 320、360、390、768、1280 像素宽度。各档均无横向溢出或导航、拉绳与控件遮挡。移动端滚动 550 像素、桌面文稿滚动 350 像素后，拉绳纵向位置不变，可点击或用回车操作；390 像素宽度另验证触控拖动、节目单开启及 Esc 关闭、朗读与音乐切换。已检查手机、滚动和桌面弹层截图。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0008.md')"
  - id: regression
    desc: 管线测试、类型检查和生产构建通过
    run: node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict: pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0008.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git diff --quiet && git diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准按提案实施前端调整？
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
    note: 已归档到 Document\archive\proposal-0008-20261201-merged.md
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
    status: pass
    choice: passed
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: ""
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
