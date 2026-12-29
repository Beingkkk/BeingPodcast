# BeingSmallWorld V8（印象派油画总序）— 制作台账

- **定位**：《Being 的世界》（`https://podcast.being.net.ai/`）永恒开篇总序（Opening Overture），不绑单篇内容
- **架构**：路线 A（65% 活态油画长河 + 35% 新版 2.8K 暗房画廊）+ 四乐章结构 + 声音方向 1（专属印象派室内乐器乐序曲 + 极简版本 A 原声独白）+ 第一乐章 `www.being.net.ai` 星璇融厚涂油画 + 新版官网矢量手写字标 `V8Wordmark` + 方案 1 片尾（暗房亚麻底 + 油画笔触光环窗 × 破壁顶叶真猫 → `TIASAILE` 紫金徽章）
- **Google Flow 工作区**：`https://flow.google.com/project/83a6456a-1276-437a-808a-ca2a71c68f18`

## 阶段 1 外部生成台账（全部完成，总实付 `$0.08` + `0` Flow 点数）

| 批次 | 模型 / 通道 | 规格 | 数量 | 实付消耗 | 状态 |
|---|---|---|---|---|---|
| `open00_canvas`（第一乐章亚麻画布与第一笔暖光） | Google Flow (`Nano Banana 3`) | `16:9`, `2K` (`2720×1530`), `x1` | 1 张 | `0` 点数 (`$0`) | 已落盘并目检通过 |
| `finale_halo`（第四乐章莫奈夜水/碎金光环画窗底盘） | Google Flow (`Nano Banana 3`) | `16:9`, `2K` (`2720×1530`), `x1` | 1 张 | `0` 点数 (`$0`) | 已落盘并目检通过 |
| `exp01`--`exp07`（7 篇印象派原画无损 16:9 宽幅延展） | Google Flow (`Nano Banana 3`, `0` 点数) | `16:9`, `2K` (`2720×1530`), `x1` | 7 张 | `0` 点数 (`$0`) | 全部落盘并逐张目检通过 |
| `v8-impressionist-overture`（专属印象派室内乐总序配乐） | Developer AI (`lyria-3.5`, `v1_ChdvZE1uYTUyMUNOZk4yT01QeHZhaC1BURIXb2RNbmE1MjFDTmZOMk9NUHh2YWgtQVE`) | 44.1 kHz MP3, 2m58s 纯器乐（零人声/零鼓点，天然内置四乐章情绪起伏） | 1 首 | `$0.08` | 已落盘并完整亲耳听检通过 |
| `vo-v8`（版本 A 极简总序独白） | 本机 `being-tts` (`Qwen3-TTS-12Hz-1.7B-Base`) | 24 kHz WAV 原生零拉伸 (`--trim-mode tail-safe` + `say_map` 锁「盛放→成放」) | 4 句 (3 场) | `$0` | 已按版本 A 重合成（保留已过审 `S03.wav`）并亲耳核验 |
| `master-mix-v8.wav` + `audio-cues-v8.ts`（91.0s 四乐章单轨初混） | 本机离线混音 (`build_v8_audio.mjs`) | 48 kHz 立体声 WAV + 2730 帧逐帧能量/人声轴（`catMorphFrame=2412`） | 1 轨 (91.0s) | `$0` | 已落盘并完整亲耳听检通过 |
| 新版官网真 2.8K 暗房实拍（3 段） | 本机无头 Chrome (`capture_v8_oil_28k.mjs`) | `2880×1620 @ 30fps` 强校验（`pigment_gallery` / `brush_reading` / `vinyl_aura`） | 3 段 (825f) | `$0` | 已录完并抽帧目检通过 |
| 5 张 `1920×1080` 核心静态风格帧 | Remotion `BeingSmallWorldStyleframesV8` | `1920×1080` PNG（`sf01` / `sf02` / `sf03` / `sf03b` / `sf04`） | 5 张 | `$0` | 全部渲染并逐张目检通过（`sf02` 已换真 2K `exp04` → `exp07`） |

## 阶段 2 执行台账（活态视频与全片工程全部完成，待 Being Studio 预览确认后渲染成片）

| 批次 | 模型 / 通道 | 规格 | 数量 | 实付消耗 | 状态 |
|---|---|---|---|---|---|
| 8 段 8s 活态印象派油画视频（`open00_canvas` + `exp01`--`exp07`，含 V8.2 补生成真正 06 号暖灯石墙庭院 `exp06.mp4`） | Google Flow (`Omni 1.2 Flash`) | `16:9`, `720p x1`（免费下载 `1080p 已高清重塑`），每段 `8s` | 8 + 1 补修段 | **`216` Flow 点数**（原 `192` + V8.2 补 `exp06` `24`，`$0` API 现金） | 全部落盘、原生 24fps 抽帧并经 `stabilize_v8_oil_frames.py` 离线稳像去沸腾转 30fps（`frames-stab30/`，残差 `0.004--0.044 px`） |
| 全片 Remotion 工程（`BeingSmallWorldV8` · V8.4 踩拍音符画廊定稿版，76.0s / 2280f）+ 单并发高精度终片渲染 | 本机 Remotion (`--concurrency=1 --crf=12 --x264-preset=slow --port=5910`) | `1920×1080 @ 30fps`, `76.0s` (`2280f`), `219.7 MB` (`23.1 Mbps`, AAC 48 kHz 立体声) | 1 条终片 | `$0` | 已正式渲染落盘 `out/BeingSmallWorld-v8.4.mp4`：`ffprobe` 校验、实片 4 帧目检与 `38--47s` 实片音轨听检全部通过（在 V8.3 基础上，重录开阔 `1680×945@2x` 真 2.8K `/worlds` 实机，精准踩拍轻触屏内 `01/02/03` 三色零闪烁 + 同调 `B4→E5→G5` 毡面钢琴轻音与微光音环飘升音符 + 展签避让退隐 + 全墙满亮下滚巡展 `04--07` + 轻点 `04` 号抽出黑胶配 `D5/A5` 落音接棒阅读页），反馈已沉淀至 `Document/video-feedback.md` |
