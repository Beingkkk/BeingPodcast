# BeingPodcast（Being 声场）

Being 的个人声音播客生产管线与静态官网仓库：把飞书长文转化为 Being 克隆音色旁白、契合文章情绪的纯音乐 BGM、文字稿对齐时间轴与单集封面，输出到静态站点并部署至 Cloudflare Pages。

## 核心目录与职责

- `Document/`：架构契约与单集生产 SOP（只放设计文档与操作指南，不放可执行脚本）。
  - [design-note.md](Document/design-note.md)：当前锁定设计基线（纯白暗房排印、自由丁达尔光柱、粒子光幕与盲听交互）。
  - [INDEX.md](Document/archive/INDEX.md)：S6 变更归档历史检索索引。
  - [architecture.md](Document/architecture.md)：数据契约、音频混音链与媒体托管切换说明。
  - [episode-workflow.md](Document/episode-workflow.md)：从飞书链接或本地文章到上线的完整 6 步操作清单。
- `SourceCode/config/`：站点配置与专栏配置唯一源。
  - `site.json`：站名、副标题、域名与 Cloudflare 项目配置（`being-podcast` / `podcast.being.net.ai`）。
  - `columns.json`：专栏定义（默认 `[]` 单一目录；填入 2 个及以上专栏时自动恢复多专栏筛选），增改专栏只改此文件。
- `SourceCode/episodes/<slug>/`：单集生产目录（`source/`、`script.md`、`episode.json`、`tts/`、`assets/`、`dist/`）。
- `SourceCode/pipeline/`：Node ESM 生产管线，复用全局技能 `feishu-wiki`、`being-tts`、`gemini-aigc`、`suno-music`、`cloudflare-deploy`。
- `SourceCode/web/`：Vite + React + TypeScript + Tailwind v4 官网源码。

## 单集生产 6 步流

1. **拉飞书原稿或传入本地正文**：`node SourceCode/pipeline/pull-feishu.mjs <飞书链接> --slug <slug>`（或直接 `prepare-script.mjs --from <file>` 免飞书拉取与免分场输入；启用多专栏时再按需附加 `--column <columnId>`）。
2. **自动生成连续口播稿与自检**：`node SourceCode/pipeline/prepare-script.mjs --slug <slug>` → 仅在提示代码/表格时微调 → `--check` 校验。
3. **克隆音色与对齐**：`node SourceCode/pipeline/run-tts.mjs --slug <slug>`（调用 `being-tts` 的 `clone.py` → `align.py` → `verify.py`）。
4. **生成封面、BGM 与配套音乐**：封面统一沿用「手绘水彩 + 细墨线 · 小行星小王子绘本风 · 无角色纯景」基调（固定起手式、构图原则与负面约束见 `Document/episode-workflow.md`）；按 `gemini-aigc` 铁律先确认费用与参数，再调用 `gemini-image.mjs` / `gemini-music.mjs` 落盘到 `episodes/<slug>/assets/`；Suno 配套音乐定稿后默认用 `suno-music` 的 `suno-record.mjs` 通过 WASAPI 回环录音，不走下载或官网导出。
5. **混音与时间轴合成**：`node SourceCode/pipeline/mix-episode.mjs --slug <slug>`（生成 `dist/audio.mp3` 与 `dist/transcript.json`）。
6. **同步站点并验证**：`node SourceCode/pipeline/sync-site.mjs`，本地预览确认后按需部署。

## 验证命令

```bash
node --test SourceCode/pipeline/test/pipeline.test.mjs
node SourceCode/pipeline/generate-demo.mjs && node SourceCode/pipeline/sync-site.mjs
pnpm --dir SourceCode/web run test:e2e
pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
```

## 项目红线

- **付费生成先确认**：任何调用 `gemini-image.mjs`、`gemini-music.mjs` 前必须先确认参数与预计费用；禁止自动执行付费 AIGC。
- **部署与域名先确认**：严禁部署到保留项目 `being-site`；站点配置固定指向 `being-podcast`。
- **中英文排版**：所有对外文案与文稿使用全角中文标点，中英/数字交界加半角空格。
- **密钥不入库**：飞书、Gemini、Cloudflare 凭证统一读取 `C:/Users/PC/.env`，绝不写入仓库文件或前端构建产物。

## BWorkflow 激活约定

本项目启用 BWorkflow 交付流程。每条提问前，提问提交 hook（如 Claude Code 的 `UserPromptSubmit`）
会注入 `bwf.js status` 的结果。请据此行动：

1. **若 status 报未初始化** → 先引导用户走 S0 定级（调 `/S0-delivery-grade`），不要直接开工。
2. **否则按注入的 `current_stage` 调对应 skill**
   （S0→`/S0-delivery-grade` … S6→`/S6-delivery-change`，轻量模式设计锁定→`/SL-delivery-design`；
   S6 proposal 实现并验证通过后归档用 `/S6-archive`）。
3. **拎出人要判的点**：把 status 里的 [V] 查证项 / [H] 判断项以选择题形式交给用户，
   **不替用户下结论**；用户选择后由你调 `node .b_workflow/bin/bwf.js result <stage> <id> <choice-id>` 落库
   （`<choice-id>` 为报告 `human_verify.options[].id`，如 `va-accept`）。
4. **不直接编辑** `.b_workflow/state.yaml` 及报告末尾的 `verify / human_verify / result` 机器块；
   只通过 `node .b_workflow/bin/bwf.js` 维护。报告正文可以直接写。
5. **报告只写流程完成情况，不写项目决策**：报告（`.b_workflow/reports/`）只精炼记录本阶段门禁结论、
   `result`、待决 [V]/[H]、下一步与决策索引。**项目决策（方案 / 取舍 / 接口 / 范围 / 根因）一律沉淀到
   项目正式文档目录**（由项目约定，未约定时询问用户一次），报告里只放指向该文档的指针，
   绝不把决策正文写进报告。
6. 跨阶段门禁以上游报告的 `result` 为唯一可信来源，不要用 `test -f` 冒充。

