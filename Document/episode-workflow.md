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
   - **全站封面画风基线**：**满幅出血浓烈厚涂印象派油画（Bold Impasto Impressionist Oil Painting）· 按篇定制情绪氛围 · 无人物无文字**（颜料与画布肌理须铺满四边，缩至画墙小图或黑胶中心圆标依然一眼可见粗放猪鬃刷痕、隆起刮刀厚涂色块与冷暖色彩并置；严禁留白边、写实照片感、平滑数码滤镜感、墨线勾边、儿童绘本或小行星圆弧）。
   - **固定媒介与笔触起手式**：`Museum-grade authentic Impressionist oil painting on coarse woven linen canvas, full-bleed 1:1 square composition, painted with bold unmistakable impasto oil brushwork, heavily loaded hog-bristle strokes, expressive sculptural palette-knife slabs, vibrant unblended broken-color optical mixing, and painterly lost-and-found edges clearly legible even at small thumbnail scale`
   - **核心构图与策展原则（去平淡、强氛围、全辑避重）**：
     - **先读正文与歌词再定空间**：严禁套用千篇一律的乡村土路、空湖或空草坡；根据文章独有心绪挑选有叙事张力的成年人空间维度（如近景光色切片、高空都市暮景、晴日风窗画室、现代铁艺玻璃穹顶、雨霁城市光镜广场、老城暮色小庭院、海岸潮汐石堤等），用光影与空间直接烘托正文氛围。
     - **与既有单集错开空间与色温**：在 `/worlds` 画墙中保持景别、时间与色温交替呼吸，避免相邻单集重复同款门窗、道路或水面构图。
     - **暗房与四边颜料漫洇适配**：所有阴影严格采用高色相叠色（普鲁士蓝、群青、钴紫、梅子紫与深焦棕，绝不用死黑或浑灰），四边保持饱满颜料层次且避免整幅过曝死白贴边，以稳稳压住 `#0A0B0E` 暗房并驱动朗读态四边真色漫洇。
   - **固定负面约束**：`full-bleed oil paint extending completely to all four edges, strictly no white border, no frame, no canvas margin, no vignette, strictly non-photographic, no photorealism, no photographic detail, no canvas-filter photo overlay, no smooth digital airbrushing, no 3D render, no ink outlines, no black contour lines, no watercolor storybook aesthetic, no childlike whimsy, no miniature curved planet, no floating planets, no generic empty dirt road or flat lake, no people, no figures, no silhouettes, no animals, no text, no letters, no signature, no watermark`
   - **可选生成通道**：优先使用 Google Flow（`Nano Banana 3` · `1:1` · `2K` · 思考等级 `中` · `x1`，下载 `2K 原始大小`）；或按确认单走 Gemini API 旗舰模型（`gemini-3-pro-image`）：

```bash
node "C:/Users/PC/.agents/skills/gemini-aigc/scripts/gemini-image.mjs" \
  --prompt "Museum-grade authentic Impressionist oil painting on coarse woven linen canvas, full-bleed 1:1 square composition, painted with bold unmistakable impasto oil brushwork, heavily loaded hog-bristle strokes, expressive sculptural palette-knife slabs, vibrant unblended broken-color optical mixing, and painterly lost-and-found edges clearly legible even at small thumbnail scale. <按单集正文与原声情绪定制的独特空间主体、光影结构与高色相冷暖色盘，阴影使用普鲁士蓝/群青/钴紫/焦棕>. Full-bleed oil paint extending completely to all four edges, strictly no white border, no frame, no canvas margin, no vignette, strictly non-photographic, no photorealism, no photographic detail, no canvas-filter photo overlay, no smooth digital airbrushing, no 3D render, no ink outlines, no black contour lines, no watercolor storybook aesthetic, no childlike whimsy, no miniature curved planet, no floating planets, no generic empty dirt road or flat lake, no people, no figures, no silhouettes, no animals, no text, no letters, no signature, no watermark" \
  --model gemini-3-pro-image --ratio 1:1 --size 2K \
  --label ep-03-cover --out-dir SourceCode/episodes/ep-03-your-topic/assets
```

2. 纯音乐 BGM（禁写真实作曲家或歌手名，保存为 `episodes/<slug>/assets/bgm.mp3`）：

```bash
node "C:/Users/PC/.agents/skills/gemini-aigc/scripts/gemini-music.mjs" \
  --prompt "<契合文章情绪的流派、乐器、BPM 与推进结构，instrumental only, no vocals>" \
  --model lyria-3.5 --image SourceCode/episodes/ep-03-your-topic/assets/cover.png \
  --label bgm --out-dir SourceCode/episodes/ep-03-your-topic/assets
```

3. 配套音乐（可选 · **优先按契合 Being 音色倾向创作并换声**）：
   - **后续作曲倾向（默认面向 Being 真实声线设计）**：
     - **模型与人声**：优先使用 Suno Pro 旗舰 `v6.1`（`chirp-junco`），**不挂 Suno Voices**；人声明确指定 `female contralto / low-alto solo vocal, dry close-mic, conversational Mandarin phrasing`，让旋律自然落在 Being 舒适胸声区（`G3 -- F4`，中位约 `A3 -- D4`），避免冲上 `A#4 / C5` 力量型摇滚飙高音或空灵女高音。
     - **编曲留白与 `Exclude Styles`**：靠指弹吉他、立式钢琴、大提琴、Rhodes 电钢等清晰原声编曲拉起副歌张力，不在人声轨堆叠多声部合唱；负向排除必加 `backing vocals, choir, duet, harmony, heavy reverb, drenched reverb, crowd, theatrical vibrato, autotune`。
   - **母带归档与本机 1:1 换声**：定稿后优先通过 `suno-export.mjs --auto` 导出 Suno Pro 官方 MP3（锁定商用版权且零系统串音；当月下载额度用完时再回退 `suno-record.mjs` WASAPI 回环录音，录音期间避免播放其他音视频或系统提示音），随后运行本机 GPU `being-music`（BS-RoFormer 分离 + Seed-VC 44.1 kHz 原调 `0` 半音 + `Clear-Balanced` 清晰均衡混音）替换为 Being 真实歌声并核查长曲分段自然度。
   - **人声适配三档决策原则（不强求）**：
     1. **全曲 1:1 换声（首选）**：仅对「纯独唱为主、人声干度高、音域落在舒适区」的曲目执行 `being-music` 整首换声（如 EP03 / EP04 / EP07）。
     2. **原唱 + 尾奏播客原声点缀（次选 · 签名落款）**：若曲目依赖高音爆发、女高音或双语和声不适合换歌声，但最后一句歌词结束后留有 **10 秒以上纯净舒缓的纯器乐尾奏**（木吉他、独奏钢琴、竖琴等），可直接截取本集播客 `tts/S*.wav` 里的收官金句，通过 `SourceCode/pipeline/add-spoken-echo.mjs` 叠加到纯器乐尾奏中作为作者本人落款（如 EP01 / EP05 / EP06）：
        - **先试听后落地**：默认预览模式支持 `--insert s1,s2` 一次输出多落点全曲与速听切片到 `.tmp/`，须亲自听验无切字、不与尾奏主旋律（如法国号/小提琴）打架后再加 `--apply` 定稿。
        - **防切字与防覆盖门禁**：脚本自动按真实 PCM 静音谷向外吸附起止点（避免 Whisper 末字时间戳偏早切掉尾音），默认拦截早于最后一句歌词结束的落点，且禁止在未指定 `--input <干净母带>` 时对已含 `spokenEcho` 的文件重复叠音。
        - **定稿自动留痕**：`--apply` 会同步写入 `assets/theme-song.mp3` 与 `dist/theme-song.mp3`，在 `assets/theme-song.json` 记录 `spokenEcho` 元数据，并更新及校验 `assets/theme-song-timeline.json` 的 `audioSha256`（既有逐行歌词时间轴保持不变）。
     3. **完整保留原版**：若尾奏本身是宏大史诗管弦乐或情绪极满、叠加平实口播会打架（如 EP02），直接保持原版，不强行点缀。

```bash
# Pro 官方 MP3 导出定稿母带（推荐）
node "C:/Users/PC/.agents/skills/suno-music/scripts/suno-export.mjs" \
  --auto --clip "https://suno.com/song/<clip-uuid>" \
  --out-dir .tmp/suno-master --name suno-master

# 路径 A：适合全曲换声 -> 本机 GPU 1:1 换声为 Being 歌声（输出到 assets/theme-song.mp3）
"D:/models/being-music/venv-vc/Scripts/python.exe" \
  "C:/Users/PC/.agents/skills/being-music/scripts/convert.py" \
  --input .tmp/suno-master/suno-master.mp3 \
  --out SourceCode/episodes/ep-03-your-topic/assets/theme-song.mp3 \
  --save-vocal

# 路径 B：不适合换歌声但有纯净器乐尾奏 -> 先试听多落点切片，满意后 --apply 落地
node SourceCode/pipeline/add-spoken-echo.mjs \
  --slug ep-06-gentle-expectation \
  --scene S06 \
  --text "这大概就是走完这一年之后，我作为一个普通人，对这个世界依然保有的那一点温柔期待。" \
  --insert 208.2,213.6

node SourceCode/pipeline/add-spoken-echo.mjs \
  --slug ep-06-gentle-expectation \
  --scene S06 \
  --text "这大概就是走完这一年之后，我作为一个普通人，对这个世界依然保有的那一点温柔期待。" \
  --insert 213.6 \
  --apply
```

产物为 `assets/theme-song.mp3` 与 `theme-song.json`，均须通过 FFmpeg 完整解码校验并在 `theme-song.json` 记录 `vocalConversion` 或 `spokenEcho` 元数据。

## 第 5 步：混音并生成双轨对齐时间轴

```bash
node SourceCode/pipeline/mix-episode.mjs --slug ep-03-your-topic
```

混音前默认通过 `lib/voice-master.mjs` 对每场口播干声执行非破坏性广播级人声母带（子段对齐 + 静音谷意群均衡 + K-Weighted 光学压缩 + 5 ms 前瞻限幅 + 逐句 `-15.6 LUFS` 锁定，原始 `tts/S*.wav` 不覆写，重混绝对幂等；如需跳过、强制开启或微调可传 `--no-voice-master` / `--voice-master` / `--voice-lufs <num>`），随后自动拼入全站 Slogan 母版、用 `acrossfade` 无缝交叉循环 BGM 并侧链闪避混音，输出 `dist/audio.mp3`、`dist/transcript.json`、`dist/cover.*`（以及存在配套音乐时转码输出 `dist/theme-song.mp3`），同时更新 `episode.json` 的时长与配套音乐元数据。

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

检查单集播放、「原声曲」切换、逐行歌词高亮与自动滚动跟随（含拖动进度条、手动滚离暂停跟随与「回正」恢复）、单曲循环、暂停及切回朗读、连续文稿跟随与点击跳转、手机竖屏布局无误后，再经确认执行构建与部署：

```bash
pnpm --dir SourceCode/web run build
node SourceCode/pipeline/deploy.mjs
```

## 第 7 步：录制单集「纯享版」完整视频（标配流程）

每期新 EP 完成第 6 步同步与 `pnpm --dir SourceCode/web run build` 后（须具备 `dist/audio.mp3` 与 `dist/theme-song.mp3`），使用项目内 `podcast-video-record` 标准化管线一键生成 1920×1080 / 30 fps 的单集「纯享版」完整 MP4（不改动官网代码，后台 GPU 静默录制不占用前台屏幕）：

- **固定一镜到底结构**：暗房正中央地址框逐字输入 `podcast.being.net.ai`（配清晰键鼠敲击声）→ 回车展开官网首页 → 底部游标点选本集并点「翻开这一篇」触发 WebGL 星盘穿越 → 点「听我读」完整播完朗读（中段穿插原画灯箱暖金掠射侧光与后段双击金句 1080×1440 油画画签，全程不断流且静音无杂音）→ 点左侧半露黑胶、右栏归顶双栏起播同步歌词 → 初段展映激光蚀刻黑胶 SIDE B 3D 视差赏盘、颜料微珠与 3D 翻面 → 约 19% 处点击右上角「熄灯听画」进入 1024 px 高清油画 × 旋转黑胶 × 单句同步歌词／呼吸指示沉浸剧场 → 曲终前约 22 秒点击「亮灯」回双栏唱完尾句并拦截自动跳集 → 顶栏小猫图标甩出金星轨衔接 `BeingSmallWorld` 莫奈夜水光环、破窗顶叶真猫变身 `TIASAILE` 徽章 + Being 原声「欢迎来我的小世界逛逛。」+ 动态本集副题 `EP.XX · <篇名>` 与通栏网址收尾（可用 `--no-curator` / `--no-immersion` 按需关闭导览彩蛋或熄灯）。
- **单集一键生成**（可附 `--build` 自动先同步并重建官网产物，或先跑 `--check` 校验前置门禁）：

```bash
node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs \
  --slug ep-09-your-topic \
  --build --nvenc
```

- **批量续录 / 快速预览 / 仅重混**：

```bash
# 仅跑前置新鲜度与资产检查
node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs --slug ep-09-your-topic --check

# 30 秒全流程快速预览（验证构图、三处官网交互彩蛋与节奏）
node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs --slug ep-09-your-topic --preview-sec 30 --nvenc

# 批量顺序补录所有尚未出片的单集
node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs --all --skip-existing --nvenc

# 保留已有正片录屏，仅重渲片尾与 48 kHz 终混
node .agents/skills/podcast-video-record/scripts/record-pure-edition.mjs --slug ep-09-your-topic --merge-only --nvenc
```

成品输出至 `SourceCode/episodes/<slug>/dist/pure-edition.mp4`，完整解码校验自动通过后必须亲自读取 `.tmp/podcast-video-record/<slug>/verify/` 下的 12 张关键节点抽帧（打字居中、选集、朗读中/后段、原画掠射侧光、双击金句画签、双栏黑胶歌词、黑胶 SIDE B 赏盘、熄灯听画剧场、亮灯后猫标星轨、真猫探头与动态副题落款）并确认全程音画偏差在 `±30 ms` 内，验收完成后再清理本次 `.tmp/podcast-video-record/<slug>/` 缓存（详规见 `.agents/skills/podcast-video-record/SKILL.md`）。

## 第 8 步：单集视频成品矩阵统一归口（短预告 / 纯享版 / MV）

每张 EP 的终版成片统一**平铺**归档至对应剧集目录 `SourceCode/episodes/<slug>/dist/`（均由 `.gitignore` 忽略不入库，且 `sync-site.mjs` 自动跳过 `.mp4`，不影响官网部署），固定采用以下语义文件名（不再带工程前缀或版本号）：

- **纯享版（B 站发送 · 官网完整录屏）**：`SourceCode/episodes/<slug>/dist/pure-edition.mp4`（由第 7 步 `podcast-video-record` 生成）。
- **短预告 · 竖屏主版（视频号发送 · 9:16）**：`SourceCode/episodes/<slug>/dist/teaser-vertical.mp4`（基于 `SourceCode/video/` 与 `small-world-craft` 经 `bundle_project.mjs render` 单并发高精度导出）。
- **短预告 · 横屏版（可选 · 16:9）**：`SourceCode/episodes/<slug>/dist/teaser-horizontal.mp4`。
- **MV（原声曲 + 全曲意象油画生长 · 16:9 宽银幕）**：`SourceCode/episodes/<slug>/dist/mv.mp4`（按独立技能 `.agents/skills/podcast-mv-craft/SKILL.md` 与 `SourceCode/video/Projects/BeingSmallWorldMV/` 母本流程制作，经 `bundle_project.mjs render` 单并发 `--crf=12 --x264-preset=slow` 导出）。

> 全站跨篇的非单期宣传片（如永恒总序 `BeingSmallWorld-v8.4.mp4`）统一归档于 `SourceCode/video/out/`；各工程 `Projects/*/out/` 与 `preview/` 仅作未定稿试渲染与临时抽帧，不留终片。
