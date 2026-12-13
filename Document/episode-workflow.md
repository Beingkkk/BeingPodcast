# 单集制作 SOP（文章输入 → 播客上线）

## 前置准备（全站一次性）：合成片头 / 片尾 Slogan 母版

首次生产真实单集前（或调整 `SourceCode/config/site.json` 的 `slogans` 文案后），先合成全站复用的 Being 音色片头与片尾母版：

```bash
node SourceCode/pipeline/build-slogans.mjs
```

产物保存在 `SourceCode/config/audio/intro.wav`、`outro.wav` 及 `slogans.meta.json`。后续单集由 `mix-episode.mjs` 自动拼入首尾（如需跳过可传 `--no-slogans`），正文文字稿不混入这两句。

## 第 1 步：输入文章（飞书链接或本地原文，二选一）

- **方式 A：拉取飞书知识库文章**

```bash
node SourceCode/pipeline/pull-feishu.mjs "https://xxx.feishu.cn/wiki/你的文档token" \
  --slug ep-03-your-topic
```

- **方式 B：直接传入本地文章（`.md` / `.txt`），无需手动分场**

```bash
node SourceCode/pipeline/prepare-script.mjs \
  --slug ep-03-your-topic \
  --from path/to/article.md \
  --title "单集标题"
```

默认采用单一节目目录（`column` 为空）；仅当后续在 `SourceCode/config/columns.json` 启用多专栏时再按需传入 `--column <columnId>`。产物位于 `SourceCode/episodes/ep-03-your-topic/source/`，同时会初始化 `episode.json`。

## 第 2 步：自动生成连续口播稿与校验（免手动分场）

若通过方式 A 拉取飞书文章，运行生成脚本：

```bash
node SourceCode/pipeline/prepare-script.mjs --slug ep-03-your-topic
```

脚本会自动清理行内格式并按句末安全字数上限（约 500 字）**内部透明切块**以适配 `being-tts`，作者无需手动切分 `## S01` 章节；官网展示时会自动还原为连续自然流文稿。仅当提示 `> [需听觉化改写：...]`（如代码块、表格、配图）时微调对应句子，然后运行校验：

```bash
node SourceCode/pipeline/prepare-script.mjs --slug ep-03-your-topic --check
```

## 第 3 步：Being 音色合成与词级对齐

```bash
node SourceCode/pipeline/run-tts.mjs --slug ep-03-your-topic
```

脚本会依次调用 `being-tts` 的 `clone.py`、`align.py` 与 `verify.py`。若某内部块覆盖率 `< 90%`，可单独重跑该块并更换种子：

```bash
node SourceCode/pipeline/run-tts.mjs --slug ep-03-your-topic --scenes 2 --seed 20240901
```

Colab 上的 `IndexTTS-2.5` 仅保留为实验入口：2026-11-30 Being 同稿试听认为音色不像本人、气氛不适合播客，已否决用于正式单集。以下命令仅供复现实验，不改变默认 Qwen 链：

```bash
python "C:/Users/PC/.agents/skills/being-tts/scripts/clone_indextts_colab.py" \
  --script SourceCode/episodes/ep-03-your-topic/script.md \
  --out-dir SourceCode/episodes/ep-03-your-topic/tts
```

此入口依赖 `colab-executor` 的官方 CLI 认证，会上传口播稿结构化文本与 Being 参考音频；首次下载模型约 5.5 GB，执行前后检查 CCU 余额。随后按 `being-tts` 文档运行 `align.py` 与 `verify.py`，再进入混音。模型使用 bilibili Model Use License Agreement，主观音色以试听为准。

## 第 4 步：生成单集封面、纯音乐 BGM 与配套音乐（最高档模型优先 · 先确认预算）

> **全管线模型选型铁律**：所有 AIGC 环节均**优先使用当前通道可获得的最高档旗舰模型**（生图在 Google Flow 优先选用 `Nano Banana 3` / 最高阶 Banana 系列，API 通道优先 `gemini-3-pro-image`；BGM 选用 `lyria-3.5` 完整曲目档；Suno 歌曲选用最新旗舰版本）；发起任何生成前须先确认参数与预算/点数。

1. 封面（`1:1` 方形，统一满幅画风基线，定稿放到 `episodes/<slug>/assets/cover.jpg`）：
   - **全站封面画风基线**：**满幅出血手绘水彩 + 细墨线 · 小行星小王子绘本风 · 无角色纯景**（颜料与水彩纹理须铺满四边，严禁留白边、手绘方框、写实摄影、3D 渲染或出现人物/动物/文字）。
   - **固定媒介起手式**：`Full-bleed edge-to-edge hand-painted watercolor and delicate warm-sepia ink line illustration filling the entire 1:1 square canvas from edge to edge with zero white border and zero paper margin, poetic The Little Prince storybook aesthetic`
   - **核心构图原则**：底部自然升起的弧面小行星地平线 + 贴合文章情绪的单一核心物件隐喻 + 铺满四边的水彩星空/云霞留白 + 随单集情绪调节色温（以联动官网封面与黑胶中心彩标）。
   - **固定负面约束**：`full-bleed pigment all the way to all four edges, strictly no white border, no frame, no pencil box outline, no paper margin, no vignette, strictly non-photorealistic, no 3D render, no glossy digital art, no people, no figures, no characters, no animals, no text, no letters, no watermark`
   - **可选生成通道**：优先使用 Google Flow（优先选用 `Nano Banana 3` / 当前最高阶 Banana 模型，`1:1` 原始尺寸）；或按确认单走 Gemini API 旗舰模型（`gemini-3-pro-image`）：

```bash
node "C:/Users/PC/.agents/skills/gemini-aigc/scripts/gemini-image.mjs" \
  --prompt "Full-bleed edge-to-edge hand-painted watercolor and delicate warm-sepia ink line illustration filling the entire 1:1 square canvas from edge to edge with zero white border and zero paper margin, poetic The Little Prince storybook aesthetic, <底部弧面小行星与单一核心物件隐喻>, <铺满四边随文章情绪调整的星空或云霞色调>, full-bleed pigment all the way to all four edges, strictly no white border, no frame, no pencil box outline, no paper margin, no vignette, strictly non-photorealistic, no 3D render, no glossy digital art, no people, no figures, no characters, no animals, no text, no letters, no watermark" \
  --model gemini-3-pro-image --ratio 1:1 --size 1K \
  --label ep-03-cover --out-dir SourceCode/episodes/ep-03-your-topic/assets
```

2. 纯音乐 BGM（禁写真实作曲家或歌手名，保存为 `episodes/<slug>/assets/bgm.mp3`）：

```bash
node "C:/Users/PC/.agents/skills/gemini-aigc/scripts/gemini-music.mjs" \
  --prompt "<契合文章情绪的流派、乐器、BPM 与推进结构，instrumental only, no vocals>" \
  --model lyria-3.5 --image SourceCode/episodes/ep-03-your-topic/assets/cover.png \
  --label bgm --out-dir SourceCode/episodes/ep-03-your-topic/assets
```

3. 配套音乐（可选）：由用户级 Skill `suno-music` 生成并试听定稿，随后默认通过 WASAPI 系统回环录音归档，不走下载或官网导出。录音期间避免播放其他音视频或系统提示音。

```bash
node "C:/Users/PC/.agents/skills/suno-music/scripts/suno-record.mjs" \
  --clip "https://suno.com/song/<clip-uuid>" \
  --out-dir SourceCode/episodes/ep-03-your-topic/assets \
  --name theme-song
```

产物为 `assets/theme-song.mp3` 与 `theme-song.json`，自动完成首尾静音裁切、非静音检查与 MP3 完整解码校验。

## 第 5 步：混音并生成双轨对齐时间轴

```bash
node SourceCode/pipeline/mix-episode.mjs --slug ep-03-your-topic
```

自动拼入全站 Slogan 母版、用 `acrossfade` 无缝交叉循环 BGM 并侧链闪避混音，输出 `dist/audio.mp3`、`dist/transcript.json`、`dist/cover.*`（以及存在配套音乐时转码输出 `dist/theme-song.mp3`），同时更新 `episode.json` 的时长与配套音乐元数据。

若本集包含配套音乐（`dist/theme-song.mp3`），在同步站点前必须生成并校验逐行歌词时间轴（自动复用本地 `being-tts` 环境的 `faster-whisper`，支持纯中文与中英双语歌词、重复副歌单调对齐及 `dist/theme-song.mp3` 的 SHA-256 绑定）：

```bash
node SourceCode/pipeline/align-theme-song.mjs --slug ep-03-your-topic
```

产物写入 `SourceCode/episodes/ep-03-your-topic/assets/theme-song-timeline.json`。换歌或重录后须重新执行本命令（可用 `--dry-run` 预览每行起止时间、`--language zh|en|auto` 覆盖语种，或用 `--check` 仅做 SHA-256 与格式校验）；若缺失或哈希不匹配，`sync-site.mjs` 会自动退回静态歌词展示。

## 第 6 步：同步到官网并本地试听

```bash
node SourceCode/pipeline/sync-site.mjs
pnpm --dir SourceCode/web dev
```

检查单集播放、「原声曲」切换、逐行歌词高亮与自动滚动跟随（含拖动进度条、手动滚离暂停跟随与「回正」恢复）、单曲循环、暂停及切回朗读、连续文稿跟随与点击跳转、手机竖屏布局无误后，再经确认执行部署：

```bash
node SourceCode/pipeline/deploy.mjs
```
