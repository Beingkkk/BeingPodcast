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
    note: |-
      warning: Not a git repository. Use --no-index to compare two paths outside a working tree
      usage: git diff --no-index [<options>] <path> <path>

      Diff output format options
          -p, --patch           generate patch
          -s, --no-patch        suppress diff output
          -u                    generate patch
          -U, --unified[=<n>]   generate diffs with <n> lines context
          -W, --function-context
                                generate diffs with <n> lines context
          --raw                 generate the diff in raw format
          --patch-with-raw      synonym for '-p --raw'
          --patch-with-stat     synonym for '-p --stat'
          --numstat             machine friendly --stat
          --shortstat           output only the last line of --stat
          -X, --dirstat[=<param1,param2>...]
                                output the distribution of relative amount of changes for each sub-directory
          --cumulative          synonym for --dirstat=cumulative
          --dirstat-by-file[=<param1,param2>...]
                                synonym for --dirstat=files,param1,param2...
          --check               warn if changes introduce conflict markers or whitespace errors
          --summary             condensed summary such as creations, renames and mode changes
          --name-only           show only names of changed files
          --name-status         show only names and status of changed files
          --stat[=<width>[,<name-width>[,<count>]]]
                                generate diffstat
          --stat-width <width>  generate diffstat with a given width
          --stat-name-width <width>
                                generate diffstat with a given name width
          --stat-graph-width <width>
                                generate diffstat with a given graph width
          --stat-count <count>  generate diffstat with limited lines
          --compact-summary     generate compact summary in diffstat
          --binary              output a binary diff that can be applied
          --full-index          show full pre- and post-image object names on the "index" lines
          --color[=<when>]      show colored diff
          --ws-error-highlight <kind>
                                highlight whitespace errors in the 'context', 'old' or 'new' lines in the diff
          -z                    do not munge pathnames and use NULs as output field terminators in --raw or --numstat
          --abbrev[=<n>]        use <n> digits to display object names
          --src-prefix <prefix>
                                show the given source prefix instead of "a/"
          --dst-prefix <prefix>
                                show the given destination prefix instead of "b/"
          --line-prefix <prefix>
                                prepend an additional prefix to every line of output
          --no-prefix           do not show any source or destination prefix
          --inter-hunk-context <n>
                                show context between diff hunks up to the specified number of lines
          --output-indicator-new <char>
                                specify the character to indicate a new line instead of '+'
          --output-indicator-old <char>
                                specify the character to indicate an old line instead of '-'
          --output-indicator-context <char>
                                specify the character to indicate a context instead of ' '

      Diff rename options
          -B, --break-rewrites[=<n>[/<m>]]
                                break complete rewrite changes into pairs of delete and create
          -M, --find-renames[=<n>]
                                detect renames
          -D, --irreversible-delete
                                omit the preimage for deletes
          -C, --find-copies[=<n>]
                                detect copies
          --find-copies-harder  use unmodified files as source to find copies
          --no-renames          disable rename detection
          --rename-empty        use empty blobs as rename source
          --follow              continue listing the history of a file beyond renames
          -l <n>                prevent rename/copy detection if the number of rename/copy targets exceeds given limit

      Diff algorithm options
          --minimal             produce the smallest possible diff
          -w, --ignore-all-space
                                ignore whitespace when comparing lines
          -b, --ignore-space-change
                                ignore changes in amount of whitespace
          --ignore-space-at-eol
                                ignore changes in whitespace at EOL
          --ignore-cr-at-eol    ignore carrier-return at the end of line
          --ignore-blank-lines  ignore changes whose lines are all blank
          -I, --ignore-matching-lines <regex>
                                ignore changes whose all lines match <regex>
          --indent-heuristic    heuristic to shift diff hunk boundaries for easy reading
          --patience            generate diff using the "patience diff" algorithm
          --histogram           generate diff using the "histogram diff" algorithm
          --diff-algorithm <algorithm>
                                choose a diff algorithm
          --anchored <text>     generate diff using the "anchored diff" algorithm
          --word-diff[=<mode>]  show word diff, using <mode> to delimit changed words
          --word-diff-regex <regex>
                                use <regex> to decide what a word is
          --color-words[=<regex>]
                                equivalent to --word-diff=color --word-diff-regex=<regex>
          --color-moved[=<mode>]
                                moved lines of code are colored differently
          --color-moved-ws <mode>
                                how white spaces are ignored in --color-moved

      Other diff options
          --relative[=<prefix>]
                                when run from subdir, exclude changes outside and show relative paths
          -a, --text            treat all files as text
          -R                    swap two inputs, reverse the diff
          --exit-code           exit with 1 if there were differences, 0 otherwise
          --quiet               disable all output of the program
          --ext-diff            allow an external diff helper to be executed
          --textconv            run external text conversion filters when comparing binary files
          --ignore-submodules[=<when>]
                                ignore changes to submodules in the diff generation
          --submodule[=<format>]
                                specify how differences in submodules are shown
          --ita-invisible-in-index
                                hide 'git add -N' entries from the index
          --ita-visible-in-index
                                treat 'git add -N' entries as real in the index
          -S <string>           look for differences that change the number of occurrences of the specified string
          -G <regex>            look for differences that change the number of occurrences of the specified regex
          --pickaxe-all         show all changes in the changeset with -S or -G
          --pickaxe-regex       treat <string> in -S as extended POSIX regular expression
          -O <file>             control the order in which files appear in the output
          --rotate-to <path>    show the change in the specified path first
          --skip-to <path>      skip the output to the specified path
          --find-object <object-id>
                                look for differences that change the number of occurrences of the specified object
          --diff-filter [(A|C|D|M|R|T|U|X|B)...[*]]
                                select files by diff type
          --output <file>       output to a specific file
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: ""
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
