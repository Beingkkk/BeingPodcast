# S6 需求变更报告 — BeingPodcast

## 门禁结论

- 当前变更：`proposal-0007`（`Type-A`），已获 Being 批准，机器门禁全绿并归档为 `ARCHIVED`。
- 归档文件：[proposal-0007-20261130-merged.md](../../Document/archive/proposal-0007-20261130-merged.md)。
- 文档快照：[architecture-v1.0.0.md](../../Document/archive/architecture-v1.0.0.md)；当前架构文档版本为 `1.0.1`。
- 归档索引：[INDEX.md](../../Document/archive/INDEX.md)。

## Agent 自检

- **分类与归档**：新增云端执行与第二 TTS 引擎按 `Type-A` 处理；审批、回归、审查、提交、归档均闭环。
- **验证结论**：`colab-executor` 本地 9 项自检通过，CLI T4 探针与 IndexTTS 新入口真实任务均完成产物哈希校验；新入口对齐生成 86 个词级节点，ASR 覆盖率 100%。项目 17 项测试、TypeScript 检查与生产构建通过。
- **文档同步**：已同步 [architecture.md](../../Document/architecture.md) 与 [episode-workflow.md](../../Document/episode-workflow.md)；未修改 `design-note.md`。
- **契约与打包**：未改变单集数据契约、默认 Qwen 生产链、前端平台范围、打包产物或构建命令，无需额外打包变更。
- **资源收尾**：本次 CLI T4 已停止；余额 1024.01 → 1022.30 CCU。剩余 2 个浏览器会话保持原状。

## 待决 [V]/[H]

- 无流程门禁待决。主观音色价值判断由 Being 试听 `Document/research/being-indextts-2.5-sample.wav` 后完成。

## 决策索引

- 变更审批与验证证据：[proposal-0007-20261130-merged.md](../../Document/archive/proposal-0007-20261130-merged.md)
- 架构与数据契约：[architecture.md](../../Document/architecture.md)
- 单集操作入口：[episode-workflow.md](../../Document/episode-workflow.md)
- 归档历史索引：[INDEX.md](../../Document/archive/INDEX.md)

## Type-C 代码缺陷留痕（2026-11-29）

- **缺陷现象**：在页面选中或播放句子时，高亮文本偶发显示错字、乱码标点（`﹌`、`Ｂ`）或 Whisper 句尾静音幻觉文字（如 `明镜需要您的支持`、`字幕志愿者 李宗盛`、`优优独播剧场` 等），且音频元数据尚未就绪时点选句子会从 `00:00` 开始播放。
- **修复落点**：
  1. [timeline.mjs](../../SourceCode/pipeline/lib/timeline.mjs)：新增 `alignWordsToSentenceText()`，通过字词级 LCS 对齐、静音零时长幻觉剔除与区间插值，把 Whisper 词级时间戳映射回 `sent.text` 原始字符序列，已重生成 `SourceCode/episodes/ep-01-small-foothold/dist/transcript.json`（53 句 100% 与原稿一致）。
  2. [TranscriptView.tsx](../../SourceCode/web/src/components/TranscriptView.tsx)：`renderSentenceText` 仅在 `sent.words` 拼接结果完全等于 `sent.text` 时逐词高亮，否则按比例高亮原始 `sent.text`，杜绝脏 ASR 词条污染界面。
  3. [PlayerContext.tsx](../../SourceCode/web/src/context/PlayerContext.tsx)：新增 `flushPendingSeek()` 并在 `audio.readyState < 1` 时缓存目标时间至 `pendingSeekRef`，避免首屏元数据未就绪前点选句子回退到片头。
  4. [pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)：补充 Whisper 幻觉剔除、乱码标点还原与单调时间戳回归用例，17 / 17 全绿。
- **只读自审**：已核对全部改动 diff 与构建产物，无阻塞问题，不涉及 design / 契约修改。

## Type-C 验收反馈留痕（2026-11-30）

- **验收结论**：Being 否决 IndexTTS-2.5 同稿样本，原因是音色不像本人、气氛不适合播客；不进入正式单集，不替换 Qwen，不继续消耗 Colab CCU 换 seed。
- **处理**：IndexTTS 入口与文档仅保留为实验能力；按 Being 选择回到本地 Qwen，以相同文稿、`--target-rate 0` 生成自然语速对照样本 `Document/research/qwen-podcast-natural/S01.wav`。
- **验证**：Qwen 样本 27.8 秒、3 句；词级对齐生成 115 个节点，ASR 覆盖率 100%。音色与播客感仍待 Being 试听，不以 ASR 结果代替价值验收。
- **只读自审**：本轮仅同步技能说明、操作文档与验收记录，未改代码、设计或数据契约，无阻塞问题。

## Type-C 变更留痕（2026-11-30，定稿录音与音乐播放启用）

- **分类**：`Type-C`。既有 `design-note.md` 已锁定配套音乐双轨与播放交互，本轮仅启用既有能力、同步首集媒体及更新用户级 skill，无设计变更，无需 proposal。
- **变更留痕**：Suno skill 新增可执行回环录音命令与定向测试；项目侧启用音乐开关、重新打包并同步 `ep-01-small-foothold`。实施约定与操作入口见 [architecture.md](../../Document/architecture.md)、[episode-workflow.md](../../Document/episode-workflow.md) 与项目 `AGENTS.md`。
- **Suno skill 验证**：17 / 17 测试通过；以第一集真实 clip 完成 8 秒短录，生成 193768 字节 MP3，实测时长 8.05 秒，峰值 0.443846、RMS 0.065468，首尾裁切、元数据与完整解码校验通过。
- **项目回归**：17 / 17 管线测试通过，TypeScript 检查与生产构建通过；生产预览中完成音乐切换、歌词展示、实际播放、单曲循环、暂停与切回朗读。5 秒系统采样峰值 0.411627、RMS 0.069387，确认真实发声。
- **文档与契约**：已同步项目操作文档；未修改 `design-note.md`，未新增数据契约，沿用既有 `themeSong` 字段与构建命令。本轮未部署线上环境。
- **资源收尾**：Suno 与预览任务标签页均使用独立会话；临时录音文件仅保留在忽略的 `.tmp/` 中，验证后清理。

review-verdict: pass

## Type-C 变更留痕（2026-11-30，朗读与音乐双模式动效）

- **分类**：`Type-C`。既有 `design-note.md` 已锁定双轨音乐与声场动效，本轮仅让 Canvas 按声道真正切换渲染效果，不改变交互或数据契约，无需 proposal。
- **实现**：[AcousticParticleField.tsx](../../SourceCode/web/src/components/AcousticParticleField.tsx) 保留朗读 36×6 粒子波面，音乐改为独立的 72 柱对称频谱光带、三层呼吸声环、中央光晕与端点微粒；复用真实 `AnalyserNode`、静默回退、光束高光、播放进度、暂停阻尼及 `prefers-reduced-motion` 静态降级。[AudioControls.tsx](../../SourceCode/web/src/components/AudioControls.tsx) 同步更新动效注释。
- **回归**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 17 / 17 通过；`pnpm --dir SourceCode/web run build` 含 TypeScript 检查与生产构建通过；`git diff --check` 无错误。
- **实际验收**：在生产预览中分别播放朗读和「乐观那一步」，截图确认两种动效视觉明确区分；目标 Canvas 间隔采样均确认实时变化，音乐暂停后采样不再变化；切回朗读恢复粒子波面并保留各声道进度。最终构建后再次完成音乐播放与 Canvas 动态复验。`prefers-reduced-motion` 分支保留，本轮未模拟系统级设置。
- **文档与审查**：已同步 [architecture.md](../../Document/architecture.md) 与 [episode-workflow.md](../../Document/episode-workflow.md)；未修改 `design-note.md`，未新增依赖或契约。只读自审未发现阻塞问题，临时预览、浏览器会话与截图均已清理。

review-verdict: pass

## Type-C 变更留痕（2026-12-01，《乐观那一步》歌词意象化与正式换歌）

- **分类**：`Type-C`。修订首集主题曲并替换已定稿音频，不改变 `design-note.md`、曲风、歌曲结构、数据契约或播放交互，无需 proposal。
- **变更**：将「焦虑」「迷茫」「虚无」「拧巴」等直白心理标签与抽象判断改为影子、脚印、鞋带、黑夜与未散的雾等动作和场景；纸张动作版本因过于戏剧化未通过调性判断，最终采用「宽慰听过就放在一旁／远处刻度变化时先写完眼前这一行」。保留「小落脚点」「问号」「门缝」「手边的事」「先走一步」等核心表达。
- **Suno 生成**：首轮普通 Create 不符合保留原曲旋律的目标。第二轮以原 clip `dba552da-08bc-45fa-a3ee-c162b7027784` 的 `Remix → Cover` 生成，保留原始 Intro／分段演唱提示／End 与 `styleTags`；免费账号 Audio Influence 固定为默认 25%。Being 选定 [候选 2](https://suno.com/song/4090facc-ea65-4cef-9cd9-125b32e9bfd6)。两轮各消耗 10 Credits，最终余额 80 Credits。
- **定稿录音**：OpenCLI 自动点击未能触发播放后，由 Being 手动点击 Play，使用同一 WASAPI 录音器完成 229 秒原始录音（峰值 0.968005、RMS 0.129392）；按平台源时长 219.88 秒截断以避免自动连播，最终 MP3 为 219.92 秒、5278868 字节，完整解码通过，SHA-256 为 `91833ee4fcf38e7d064e3cf73a975c07dbcf9e6840ce5809ca338e0d93d200b6`。元数据已校正为候选 2 链接、纯净定稿歌词与 `wasapi-loopback`。
- **回归与验收**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` 19 / 19 通过；TypeScript 检查与生产构建通过；assets、dist 与站点 public 音频哈希一致。生产预览确认第一集音乐实际播放至 00:46、频谱显示、新版歌词展示、暂停及切回朗读均正常。
- **发布状态**：已重新混音并同步本地站点，未部署线上。旧歌词逐行时间轴因音频哈希不匹配自动回退为静态歌词，未错误复用；若需恢复逐行跟随，须为新录音重新对齐。
- **只读自审**：本轮仅改变歌词、正式音乐及对应生成产物，未修改管线或前端实现，无阻塞问题。

review-verdict: pass

## 下一步

本轮歌词修订与正式换歌已完成，Being 已选定候选 2，本地生产预览验证通过；线上部署不在本轮授权范围内。共享 `S6` 仍有 `proposal-0008`、`proposal-0009` 待统一闭环，本轮不单独切换全局阶段。

## 前端变更实施记录（2026-12-01）

- [proposal-0008](../../Document/archive/proposal-0008-20261201-merged.md) 已由 Being 批准并归档。实施结果及验收约定见 [设计基线](../../Document/design-note.md)。
- 提案存在、回归测试和代码审查门禁通过。浏览器验证覆盖五档视口，实际验证记录见提案「代码审查」。
- 提交验证通过，提案状态为 `ARCHIVED`。

## Type-C 小窗口样式修复（2026-12-01）

- [TranscriptView.tsx](../../SourceCode/web/src/components/TranscriptView.tsx) 调整文稿工具栏。Edge 在 480 像素宽度实测背景透明，吸顶定位正常，已核对实际截图。

## Type-C 文稿分组与音乐栏背景修复（2026-12-01）

- 实现与审查见 [文稿间距生成](../../SourceCode/pipeline/lib/script-parser.mjs)、[文稿显示](../../SourceCode/web/src/components/TranscriptView.tsx) 和 [音乐栏](../../SourceCode/web/src/pages/RadioWorkspacePage.tsx)。首集仅补写 12 个段落间距标记，原有句词文本和时间戳逐项一致。
- 定向管线测试 6 项及生产构建通过。Edge 生产预览在 390、1280 像素宽度下验证段内间距 4 像素、分组间距 24 像素和音乐栏透明，已核对窄屏截图。

## 歌词跟随实施（2026-12-01）

- [proposal-0009](../../Document/archive/proposal-0009-20261201-merged.md) 已由 Being 批准并归档。审查及实际浏览器验证见提案，设计与数据契约见 [设计基线](../../Document/design-note.md) 和 [架构](../../Document/architecture.md)。
- 提案回归、代码审查和提交门禁全部通过，状态为 `ARCHIVED`。

## Type-C 播放器窄屏滚动修复（2026-12-01）

- [播放器](../../SourceCode/web/src/components/AudioControls.tsx) 和 [单集页面](../../SourceCode/web/src/pages/RadioWorkspacePage.tsx) 调整既有控件组位置。[文稿工具栏](../../SourceCode/web/src/components/TranscriptView.tsx) 提供窄屏回到当前句的入口。
- 生产构建通过。Edge 实测 320×568、390×844、667×375、768×1024 和 1280×900，核对滚动后控件位置、水平溢出和文章末行可见性。另实测播放、暂停、进度控件、声道切换、循环切换、朗读进度恢复和文稿跟随回正。

## 换歌与前端整合发布（2026-12-01）

- 整合 Being 选定的 Suno 候选 2。原录音缺少前两句并录入连播，改用独立 Chrome 进程的 WASAPI 回环从头录制。219.92 秒 MP3 全量解码通过，首两句与片尾经复核。新时间轴与发布路径见 [proposal-0009](../../Document/archive/proposal-0009-20261201-merged.md)。
- 发布范围包括已批准的前端适配及歌词跟随、文稿与播放器修复，以及首集定稿歌曲。生产目标为 Cloudflare Pages 项目 `being-podcast`，沿用 `podcast.being.net.ai`。
- 打包验证通过，目录、歌词时间轴和录音校验和一致。Edge 生产预览在 390×844 和 1280×900 实测新录音、歌词定位、手动回正与循环。沿用既有构建和部署入口。

## Type-C 「关于」弹层文案与站点简介统一（2026-12-08）

- **分类**：`Type-C`。更新 [AboutModal.tsx](../../SourceCode/web/src/components/AboutModal.tsx) 的弹层介绍文案与移动端响应式间距，并按同一调性同步 [site.json](../../SourceCode/config/site.json)（`tagline` / `description`）与 [index.html](../../SourceCode/web/index.html)（页面 / OG / Twitter 描述），保留 `design-note.md` 锁定的个人定位、制作形态简介、主站链接、邮箱、公众号二维码及滚动结构，无需 proposal。
- **验证与自审**：已执行 `sync-site.mjs` 同步 `catalog.json` 与 `rss.xml`，管线单测、`tsc --noEmit` 与 `vite build` 通过；生产预览真实 Chrome 在 `1280×800` 与 `390×844` 核对截图，确认新版三段文案渲染正确、无水平溢出且移动端整屏完整显示无底部裁切，并核对 `dist/index.html`、`catalog.json` 与 `rss.xml` 元数据一致。只读自审 diff 无阻塞问题，临时验证脚本与截图已清理，未部署线上。

review-verdict: pass

## 「Being 的世界」暗房策展三页重构归档（2026-12-13）

- [proposal-0014](../../Document/archive/proposal-0014-20261213-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.13`，旧快照 [design-note-v1.0.12.md](../../Document/archive/design-note-v1.0.12.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 27/27、TypeScript 检查与生产构建、Playwright Chrome 端到端 10/10（含回首页满屏无黑边与 `transform: none` 硬断言、WebGL 居中真迹 × 环绕星盘旋涡穿越、14 篇溢出徕卡滑动刻度尺、真实鼠标双击 Logo 硬币与 slogan、新版双邮箱关于弹层及手机 320px/390px 零溢出）全绿，并完成逐帧真机视觉验收。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），无需调整部署形态；线上部署等待单独指令。

## 单篇播放页结构统一与黑胶／画作实时节奏洒光归档（2026-12-13）

- [proposal-0015](../../Document/archive/proposal-0015-20261213-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.14`，旧快照 [design-note-v1.0.13.md](../../Document/archive/design-note-v1.0.13.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 29/29、TypeScript 检查与生产构建、Playwright Chrome 端到端 11/11（覆盖同源音频零预拉取、首页与单篇黑胶／画作 Canvas 动态像素变化、统一双轨控台、播歌自动切舒展歌词与不断流切回正文、歌词跨段跟随／回正／回顶、`prefers-reduced-motion` 静态降级与 `320px/390px` 零溢出）全绿，并逐帧核验桌面与移动端真机截图。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），无需调整部署形态；本地提交与线上部署等待单独指令。

## 文章朗读封面「四边真色水彩漫洇 × 微幅暗房显影」归档（2026-12-13）

- [proposal-0016](../../Document/archive/proposal-0016-20261213-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.15`，旧快照 [design-note-v1.0.14.md](../../Document/archive/design-note-v1.0.14.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 29/29、TypeScript 检查与生产构建、Playwright Chrome 端到端 11/11 全绿，逐帧对比审阅冷色调 EP02 朗读态、暖色调 EP06 朗读态、`390px` 移动端朗读态及 EP02 音乐态真机截图，确认四边真色水彩漫洇与湿边水痕潮汐自然护眼、零金光残留与零裁切。
- 打包备忘：前端静态构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态保持不变；本地提交与线上部署等待单独指令。

## 首页文稿音频双轨同步与暗房点击／移动交互彩蛋归档（2026-12-14）

- [proposal-0017](../../Document/archive/proposal-0017-20261214-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.16`，旧快照 [design-note-v1.0.15.md](../../Document/archive/design-note-v1.0.15.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 29/29、TypeScript 检查与生产构建、Playwright Chrome 端到端 12/12 全绿（新增首页文稿朗读同步、惰性 `transcript.json` 实时字幕、四边真色水彩漫洇、双轨浮窗暂停驻留／倍速／切轨／跨页不断流、以及移动星链、慢门光丝、5 连击暗房手记签、长按慢门曝光环、白墨私语与随机罗盘彩蛋全链路断言），并逐帧审阅桌面与 `390px` 移动端真机截图。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），无需调整部署形态；本地提交与线上部署等待单独指令。

## 跨篇浏览不默认切换音频归档（2026-12-14）

- [proposal-0018](../../Document/archive/proposal-0018-20261214-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.17`，旧快照 [design-note-v1.0.16.md](../../Document/archive/design-note-v1.0.16.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 29/29、TypeScript 检查与生产构建、Playwright Chrome 端到端 13/13 全绿（新增跨篇原声与文稿朗读不断流、翻页不断流、回首页保留聚焦与主动点播目标篇收起异篇浮条全链路断言），并审阅单篇异篇续播浮条真机截图确认无遮挡。
- 打包备忘：前端静态构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态保持不变；本地预览已同步最新构建产物，本地提交与线上部署等待单独指令。

## 首页指针柔焦显影光池升级与发版缓存黑屏根治归档（2026-12-14）

- [proposal-0019](../../Document/archive/proposal-0019-20261214-merged.md)（`Type-B` + `Type-C` 缓存修复）已由 Being 拍板批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.18`，旧快照 [design-note-v1.0.17.md](../../Document/archive/design-note-v1.0.17.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 29/29、TypeScript 检查与生产构建（自动产出 `dist/assets/404.html`、`dist/fonts/404.html`、`dist/media/404.html`）、Playwright Chrome 端到端 13/13 全绿，逐帧审阅桌面悬停柔焦显影光池、5 连击柔焦光潮手记与长按曝光环真机截图确认零硬线条与零尾迹。
- 打包备忘：HTML 入口与 `/data/*` 改为 `public, max-age=0, must-revalidate`，`_redirects` 仅列精确 SPA 路由并由构建钩子生成资源子目录 `404.html`；Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai` 形态不变。

## 首页默认最新一篇、文章飞书创建时间标记与 EP05 对齐归档（2026-12-15）

- [proposal-0020](../../Document/archive/proposal-0020-20261215-merged.md)（`Type-B` + EP05 内容同步）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.19`，旧快照 [design-note-v1.0.18.md](../../Document/archive/design-note-v1.0.18.md)）与 [architecture.md](../../Document/architecture.md)（`v1.0.4`，旧快照 [architecture-v1.0.3.md](../../Document/archive/architecture-v1.0.3.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：EP05 仅重跑 `S02` 本地 TTS 与对齐（覆盖率 100%，全集 5/5 通过）并重混音，`feishu-diff` 核对正文逐字一致；`sync-site.mjs` 完成 6 集同步与 1535 字思源宋体子集重建；管线单测 31/31、TypeScript 检查与生产构建、Playwright Chrome 端到端 13/13 全绿，并逐帧审阅桌面与 `390px` 移动端真机截图（顺手修复窄屏眉区换行孤点并复验通过）。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），新增可选字段 `createdAt` 完全向后兼容，无需调整部署形态；本地提交与线上部署等待单独指令。

## 暗房油画笔触呼应与第一批高回报前端优化归档（2026-12-20）

- [proposal-0021](../../Document/archive/proposal-0021-20261220-merged.md)（`Type-B`）已由 Being 验收认可并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.20`，旧快照 [design-note-v1.0.19.md](../../Document/archive/design-note-v1.0.19.md)）与 [architecture.md](../../Document/architecture.md)（`v1.0.5`，旧快照 [architecture-v1.0.4.md](../../Document/archive/architecture-v1.0.4.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：`sync-site.mjs` 同步 7 期节目与双档封面（`cover.webp` 768px + `cover-hd.webp` 1024px），管线单测 31/31、TypeScript 检查与生产构建、Playwright Chrome 端到端 13/13 全绿，并完成两轮桌面与 `390px` 移动端真机视觉自检与精修。
- 打包备忘：前端静态构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）形态保持不变；新增可选 `coverHdUrl` 完全向后兼容。

## 印象派光影思绪与笔触深化（第二批核心组合）及冷启首点空漩涡修复归档（2026-12-20）

- [proposal-0022](../../Document/archive/proposal-0022-20261220-merged.md)（`Type-B`）已由 Being 验收认可并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.21`，旧快照 [design-note-v1.0.20.md](../../Document/archive/design-note-v1.0.20.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 32/32、TypeScript 检查与生产构建、Playwright Chrome 端到端 15/15（含冷启首点与 550ms 弱网延迟专项回归）全绿，完成真机 Chrome 录屏与全套截图视觉验收。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），零新增依赖、零数据契约变更；本地提交与线上部署等待单独指令。

## 隐秘手写画角落款与文末手稿落款归档（2026-12-20）

- [proposal-0023](../../Document/archive/proposal-0023-20261220-merged.md)（`Type-B`）已由 Being 验收认可并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.22`，旧快照 [design-note-v1.0.21.md](../../Document/archive/design-note-v1.0.21.md)）与 [architecture.md](../../Document/architecture.md)（`v1.0.6`，旧快照 [architecture-v1.0.5.md](../../Document/archive/architecture-v1.0.5.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：`sync-site.mjs` 完成 EP07 `coverSignatureCorner: "bottom-left"` 目录同步，管线单测 32/32、`tsc --noEmit`、生产构建（`ArtistSignature` 独立懒加载分包 `3.79 kB` gzip）与 Playwright Chrome 全量 16/16 + 定向落款回归全绿，完成三轮桌面与 `390px` 移动端真机视觉自检与手感定稿。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），新增可选字段 `coverSignatureCorner` 完全向后兼容，不改封面原图；本地提交与线上部署等待单独指令。

## 暗房材质触感、专属灵魂彩蛋、同笔手写主标题与画室天光排印归档（2026-12-20）

- [proposal-0024](../../Document/archive/proposal-0024-20261220-merged.md)（`Type-B`）已由 Being 验收通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.23`，旧快照 [design-note-v1.0.22.md](../../Document/archive/design-note-v1.0.22.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 32/32、`tsc --noEmit` 与 Vite 生产构建（按需懒加载分包 `RakingLightCanvas` `2.27 kB`、`BlueprintXRayOverlay` `3.83 kB`、`QuotePostcardModal` `5.13 kB` gzip）及 Playwright Chrome 全量 17/17 端到端回归全绿，`git diff --check` 无空白缺陷，并完成多轮桌面与 `320px/390px` 移动端真机截图视觉验收。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），零新增 npm 依赖与零后端数据契约变更；本地提交与线上部署等待单独指令。

## Type-C 个人主站链接与展示域名修复留痕（2026-12-20）

- **分类**：`Type-C`。修复个人主站外链与界面展示域名缺失 `www.` 的瑕疵，不改变 `design-note.md`、数据契约或部署形态，无需 proposal。
- **修复落点**：
  1. [site.json](../../SourceCode/config/site.json)：将 `mainSiteUrl` 由 `https://being.net.ai` 修正为 `https://www.being.net.ai`。
  2. [AboutModal.tsx](../../SourceCode/web/src/components/AboutModal.tsx) 与 [WorldsGalleryPage.tsx](../../SourceCode/web/src/pages/WorldsGalleryPage.tsx)：将兜底链接同步改为 `https://www.being.net.ai`，展示文本直接由 `mainSiteUrl` 剥离协议与末尾斜杠派生（渲染为 `www.being.net.ai`），防止配置与展示再次漂移。
  3. [stage-effects.spec.ts](../../SourceCode/web/e2e/stage-effects.spec.ts)：在「关于」弹层与 `/worlds` 页脚补齐 `href="https://www.being.net.ai"` 与展示文本 `www.being.net.ai` 的断言。
- **验证与视觉自检**：已执行 `node SourceCode/pipeline/sync-site.mjs` 同步 7 期节目与 `catalog.json`；`node --test SourceCode/pipeline/test/pipeline.test.mjs` 32 / 32 通过；`pnpm --dir SourceCode/web run build`（含 `tsc --noEmit`）通过且 `dist/assets/` 确认零旧链接残留；定向 Playwright E2E 2 / 2 通过，已亲自读取 `desktop-about-modal.png` 核对渲染效果正常。
- **只读自审**：核对全部相关改动 diff 与构建产物，无阻塞问题，未修改机器块与设计基线；本地提交与线上部署等待单独指令。

## 黑胶唱片「翻面看 SIDE B」收藏压片档案彩蛋归档（2026-12-20）

- [proposal-0025](../../Document/archive/proposal-0025-20261220-merged.md)（`Type-B`）已由 Being 验收认可并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.24`，旧快照 [design-note-v1.0.23.md](../../Document/archive/design-note-v1.0.23.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 `32/32`、`tsc --noEmit` 与 Vite 生产构建（`VinylSideBModal` 按需懒加载独立分包 `6.96 kB` gzip）及 Playwright Chrome 端到端回归（含不断流翻面、灯箱／题眉双入口与 `390px` 移动端）全绿，完成桌面与移动端真机截图视觉验收。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），零新增 npm 依赖与零数据契约变更；本地提交与线上部署等待单独指令。

## 单篇收折检索栏、自托管衬线拉丁体与关于弹层／静默赏光收口归档（2026-12-20）

- [proposal-0026](../../Document/archive/proposal-0026-20261220-merged.md)（`Type-B`）已由 Being 验收认可并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.25`，旧快照 [design-note-v1.0.24.md](../../Document/archive/design-note-v1.0.24.md)），并已追加索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 `32/32`（含 `editorialLatin` 字体清单测试）、`tsc --noEmit && vite build`、`git diff --check` 与 Playwright Chrome 全量 `19/19` 端到端回归全绿，完成首页混排标题、单篇收折／展开检索、静默赏光及「关于」弹层桌面与 `390px` 移动端两轮截图视觉验收。
- 打包备忘：前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`），新增开源 SIL OFL 字体源 `SourceCode/config/fonts/cormorant-garamond-latin-{500,600}-normal.woff2`，零外部字体 CDN 请求与零新增运行时 npm 依赖；本地提交与线上部署等待单独指令。

## 上线前架构整理与防复发门禁加固归档（2026-12-20）

- [proposal-0027](../../Document/archive/proposal-0027-20261220-merged.md)（`Type-D`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，架构契约已合并至 [architecture.md](../../Document/architecture.md)（`v1.0.7`，旧快照 [architecture-v1.0.6.md](../../Document/archive/architecture-v1.0.6.md)），并已同步更新研发引导入口 [AGENTS.md](../../AGENTS.md) 与归档索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：`sync-site.mjs` 完成 7 期与全站 `1683` 字自托管思源宋体子集重建（停止打包废弃 `IBM Plex Mono`）；管线单测 `35/35`、`tsc --noEmit && vite build`、`deploy-preflight.mjs` 9 项架构门禁、`git diff --check` 及 Playwright Chrome 全量 `19/19`（含同源封面零重复下载与 `catalog.json?v=` 强版本断言）全部通过，完成 6 张桌面与 `390px` 移动端真机截图视觉验收。
- 打包备忘：前端静态构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态保持不变，`deploy.mjs` 已强制前置 `runDeployPreflight()` 拦截缓存、字体、404 与单文件 25 MiB 回归；未擅自删除既有死资源，本地 Git 提交与线上部署等待 Being 单独确认。

## 移动端加载、渲染与弱网缓冲第一梯队深度优化归档（2026-12-20）

- [proposal-0028](../../Document/archive/proposal-0028-20261220-merged.md)（`Type-D`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，架构契约已合并至 [architecture.md](../../Document/architecture.md)（`v1.0.8`，旧快照 [architecture-v1.0.7.md](../../Document/archive/architecture-v1.0.7.md)），并已同步更新 [AGENTS.md](../../AGENTS.md) 与归档索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：`sync-site.mjs` 完成 7 期三档封面（512 px `cover-sm.webp` `49.0--71.3 KB`）、`+faststart` AAC-LC `.m4a`（朗读 `63.0--66.5 kbps` / 原声 `98.1--98.9 kbps`）与静态双层思源宋体（核心 475 字 `101.3 KB` + 按需扩展 947 字 `174.7 KB`）重建；管线单测 `38/38`、`tsc --noEmit && vite build`、`deploy-preflight.mjs` 全量门禁（`catalog v=afee82d1`）及 Playwright Chrome 全量 `19/19` 全部通过，移动首屏传输量由约 `1,061 KB` 降至 `420.7 KB`（`-60.3%`），桌面体验 100% 无损，并完成桌面与 `390px` 移动端视觉截图验收。
- 打包备忘：前端静态构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态保持不变，构建前须在含 `fontTools` 与 `ffmpeg` 的本机环境运行 `sync-site.mjs` 生成双层静态字体、三档封面与 AAC `.m4a` 音频；`deploy-preflight.mjs` 已新增音频码率、移动封面与字体预算强门禁。

## Type-C 线上热修留痕（2026-12-20，Cloudflare Pages `.m4a` 边缘缓存与 Range 206 修复）

- **缺陷现象**：首次部署 `proposal-0028` 后线上实测 `audio.m4a` 的 `Range: bytes=0-16383` 请求返回 `cf-cache-status: DYNAMIC` 与 `200 OK` 全量下发（忽略 `Range`），根因为 Cloudflare CDN 官方默认缓存后缀列表包含 `.mp4`/`.mp3` 但不含 `.m4a`，会破坏边缘缓存并导致 iOS Safari 音频起播与拖拽异常。
- **修复落点**：
  1. [audio-optimize.mjs](../../SourceCode/pipeline/lib/audio-optimize.mjs) 与 [sync-site.mjs](../../SourceCode/pipeline/sync-site.mjs)：保持完全相同的 `+faststart` AAC-LC 64k/96k 编码参数，将 Web 分发容器后缀由 `.m4a` 切换为音频型 `.mp4`（`audio.mp4` / `theme-song.mp4`），RSS 仍输出 `type="audio/mp4"`。
  2. [_headers](../../SourceCode/web/public/_headers)：新增 `/media/*.mp4` 规则（`! Content-Type` + `Content-Type: audio/mp4`），剥离默认 `video/mp4` 并声明标准音频 MIME。
  3. [deploy-preflight.mjs](../../SourceCode/pipeline/lib/deploy-preflight.mjs)、[pipeline.test.mjs](../../SourceCode/pipeline/test/pipeline.test.mjs)、[perf-loading.spec.ts](../../SourceCode/web/e2e/perf-loading.spec.ts)、[stage-effects.spec.ts](../../SourceCode/web/e2e/stage-effects.spec.ts)、[architecture.md](../../Document/architecture.md) 与 [AGENTS.md](../../AGENTS.md)：新增永久阻断 `.m4a` 上线与强制校验 `/media/*.mp4` 头的预检门禁，并同步文档与测试正则。
- **验证与线上复测**：重跑 `sync-site.mjs`、`pipeline.test.mjs`（38/38 通过）、`tsc --noEmit && vite build`、`deploy-preflight.mjs`（`catalog v=7d7545c0`）与定向 Playwright E2E（5/5 通过）；重新部署 Cloudflare Pages `being-podcast` 后实测 `https://podcast.being.net.ai/media/ep-07-standing-on-the-shore/audio.mp4?v=10b6a537` 首次冷启即返回 `HTTP/1.1 206 Partial Content`、`Content-Type: audio/mp4`、`content-range: bytes 0-16383/3457845`，二次请求立即命中 `cf-cache-status: HIT`。
- **只读自审**：核对全部 10 个改动文件 diff 与线上响应头，无阻塞问题，未修改机器块与设计基线。

review-verdict: pass

## 生产管线内置广播级口播人声母带链归档（2026-12-22）

- [proposal-0029](../../Document/archive/proposal-0029-20261222-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，架构契约已合并至 [architecture.md](../../Document/architecture.md)（`v1.0.9`，旧快照 [architecture-v1.0.8.md](../../Document/archive/architecture-v1.0.8.md)），并已同步更新 [episode-workflow.md](../../Document/episode-workflow.md)、[AGENTS.md](../../AGENTS.md) 与归档索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：管线单测 `41/41`（含 WAV 扩展解码、子段拼接对齐、静音谷意群均衡、尖峰防压低、静音/越界透传、非破坏性与配置优先级）与前端 `tsc --noEmit` 全绿，`git diff --check` 无空白异常；EP08 原始干声归位后连续两次执行 `mix-episode.mjs` 实测句级响度收敛 `[-19.8, -14.1] -> [-15.7, -15.6] LUFS`、4 个原始 `tts/S0*.wav` 零改动、两次 `dist/audio.mp3` SHA-256 逐比特一致（`BF888C069A4C034E7D9D03C5E67E23A9A861A8C5A9D9932D6E27E56EF7267630`），FFmpeg EBU R128 实测 `I = -16.5 LUFS`、`LRA = 2.4 LU`、`True Peak = -3.3 dBFS` 并完成实听复核。
- 打包备忘：零新增依赖、零前端改动、`episode.json` 仅增补可选 `mixOptions.voiceMaster / voiceTargetLufs / voiceCeilingDbfs` 向后兼容字段，构建与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态保持不变；本地 Git 提交与线上部署等待单独指令。

## 原声音乐三态循环播放与首尾回绕切曲归档（2026-12-22）

- [proposal-0030](../../Document/archive/proposal-0030-20261222-merged.md)（`Type-B`）已由 Being 批准、验证通过并归档为 `ARCHIVED`，设计基线已合并至 [design-note.md](../../Document/design-note.md)（`v1.0.26`，旧快照 [design-note-v1.0.25.md](../../Document/archive/design-note-v1.0.25.md)），并已追加归档索引 [INDEX.md](../../Document/archive/INDEX.md)。
- 门禁与验证：`sync-site.mjs` 完成静态双层中文字体同步（核心 `483` 字 `103 KB` + 扩展 `1030` 字 `188 KB`）；`bwf.js verify` 全绿 -- 管线单测 `41/41`、`tsc --noEmit && vite build`、`deploy-preflight.mjs`（`catalog v=6b6e16a1`）及 Playwright Chrome 全量 `20/20`（含最后一首真实 `ended` 自动回绕至 `01`、三态循环切换、首尾回绕切曲、单篇跟随、异篇伴听不抢跳与 `320px / 390px` 窄屏零溢出）全部通过，完成桌面与移动端真机截图视觉验收。
- 打包备忘：零新增依赖、零数据契约变更，前端静态构建命令仍为 `pnpm --dir SourceCode/web run build`（Cloudflare Pages 项目 `being-podcast` / `podcast.being.net.ai`）；本地 Git 提交与线上部署等待单独指令。

## Type-C 音乐空隙歌词保持与静谧呼吸符修复留痕（2026-12-23）

- **分类**：`Type-C`。修复熄灯听画与首页播放原声曲时，在音乐空隙错误回退到默认标志句（常含歌名）的代码缺陷，不修改 `design-note.md`、数据契约、构建或部署形态，无需 proposal。
- **缺陷根因**：`media.ts` 中的 `getActiveLyricLine` 仅做严格 `[start, end)` 区间匹配，音乐前奏、句间换气停顿、长器乐间奏与尾奏均返回 `null`；熄灯 `ImmersionCaption` 与首页 `CinemaLiveCaption` 在拿到 `null` 时直接回退至 `getSignatureLyricLine(episode)`（默认首段 `[Chorus]` 第一句，现有 8 首歌中 5 首直接含歌名），且 `LyricsView` 在短句间停顿亦存在高亮瞬灭闪烁。
- **修复落点**：
  1. [media.ts](../../SourceCode/web/src/lib/media.ts)：新增 `resolveLyricTimingState()` 与 `resolveActiveLyricState()`（阈值 `LYRIC_INTERLUDE_GAP_SEC = 5`、`LYRIC_HOLD_TAIL_SEC = 1.6`），短句间停顿（`< 5s`）与长间奏／尾奏前 `1.6s` 余韵保持上一句不跳变，前奏、长间奏与尾奏转入静谧呼吸态；`getActiveLyricLine()` 同步升级复用。
  2. [LyricBreathIndicator.tsx](../../SourceCode/web/src/components/LyricBreathIndicator.tsx) 与 [index.css](../../SourceCode/web/src/index.css)：新增三点星尘微光静谧呼吸符（纯 GPU `opacity`/`transform` CSS 动画，暂停与 `prefers-reduced-motion` 自动静默定格，零 JS `rAF` 开销与零新增可见汉字）。
  3. [DarkroomImmersionOverlay.tsx](../../SourceCode/web/src/components/DarkroomImmersionOverlay.tsx)、[CinemaEntrancePage.tsx](../../SourceCode/web/src/pages/CinemaEntrancePage.tsx) 与 [LyricsView.tsx](../../SourceCode/web/src/components/LyricsView.tsx)：接入统一语义状态（保持原始字符串 selector 零多余重渲染，单曲循环 `outro -> intro` 呼吸符无缝衔接；双栏歌词短停顿稳持高亮、长间奏自然淡出）。
  4. [stage-effects.spec.ts](../../SourceCode/web/e2e/stage-effects.spec.ts)：新增覆盖首页、熄灯听画、双栏歌词及 `390px` 移动端的前奏／短空隙／长间奏／暂停定格端到端回归用例。
- **验证与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `43/43` 通过、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 通过、`node SourceCode/pipeline/lib/deploy-preflight.mjs` 架构门禁通过、`git diff --check` 无空白缺陷；定向 Playwright Chrome 回归 `4/4` 通过，已亲自逐帧核验首页前奏呼吸符（桌面与 `390px` 移动）、熄灯前奏／长间奏呼吸符与开唱歌词 5 张真机截图，确认位置对齐、零布局抖动与零溢出。
- **只读自审**：已核对全部 7 个新增／修改文件 diff，无阻塞问题，未改动机器块、设计基线或既有未提交改动；本地提交与线上部署等待单独指令。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify: []
human_verify: []
result:
  proposal-approved:
    status: pending
    choice: pa-approve
    note: ""
    by: user
```

<!-- END_BWF_STATE -->
