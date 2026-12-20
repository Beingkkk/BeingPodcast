# BeingPodcast 系统架构与数据契约

## 1. 系统边界

仓库采用「离线生产管线 + 纯静态官网」架构：

- **生产侧（`SourceCode/pipeline/`）**：纯 Node ESM 脚本，串联本机已配置的四个全局技能：
  - `feishu-wiki`：拉取飞书知识库文章与插图（同时支持 `prepare-script.mjs --from <file>` 直接传入本地原文）。
  - `being-tts`：默认基于本地 `Qwen3-TTS-12Hz-1.7B-Base` 逐句合成 Being 音色，并用 `faster-whisper` 生成词级时间轴；`clone_indextts_colab.py` 保留官方 Colab CLI 上的 `IndexTTS-2.5` 实验入口，但 2026-11-30 同稿试听未通过 Being 的音色与播客气氛验收，不用于正式单集。支持通过 `build-slogans.mjs` 一次合成并复用全站片头/片尾 Slogan 母版；长文章由 `buildContinuousScript()` 内部自动透明切块，对作者无感。
  - `gemini-aigc`：生成 1:1 单集封面与契合情绪的纯音乐 BGM（生成前先确认费用与参数）。
  - `suno-music`（用户级 Skill）：创作单集配套音乐，定稿后默认通过 Windows WASAPI 系统回环录音归档 `theme-song.mp3` 与 `theme-song.json`（不依赖下载或官网导出），经 `mix-episode.mjs` 统一打包为 `dist/theme-song.mp3` 并透出到 `catalog.json`。
  - `cloudflare-deploy`：将 `SourceCode/web/dist` 发布到独立 Cloudflare Pages 项目 `being-podcast`。
- **展示侧（`SourceCode/web/`）**：纯白黑白暗房风的一页式纯静态单页应用（桌面端取消横贯顶栏，左栏设放大电台铭牌与单一节目单，支持按 `columns.json` 配置 2 个及以上专栏时扩展多专栏筛选；右侧搭载无灯具自由丁达尔空气光柱与穿光显影浮尘、物理弹簧拉绳盲听开关、朗读 3D 声场粒子光幕、音乐对称频谱光带与霞鹜文楷通透连续文稿；支持同一单集在「文章朗读 / 同情绪音乐」双声道间切换并独立记忆进度、音乐态提供 `歌词 / 原文` 舞台切换、无本地音乐音频时直接以原生暗房提示「这个节目暂没有音乐表达」；切换单集默认静默预加载，不自动播放；手机竖屏通过轻量浮栏呼出抽屉式节目单），读取 `/data/catalog.json` 与每集的 `/media/<slug>/transcript.json` 实现连续文稿实时跟踪、点击跳播与检索。

## 2. 数据契约

### 2.1 `SourceCode/episodes/<slug>/episode.json`

```json
{
  "slug": "ep-01-human-agent-boundary",
  "episodeNumber": 1,
  "title": "当 Agent 接手执行，人还剩下哪些不可让渡的判断？",
  "column": "",
  "summary": "200 字以内单集导语",
  "publishedAt": "2026-11-26",
  "createdAt": "2026-11-26T15:16:49+08:00",
  "durationSec": 39.2,
  "chapterCount": 3,
  "feishuUrl": "https://xxx.feishu.cn/wiki/...",
  "isDemo": false,
  "status": "published",
  "coverSignatureCorner": "bottom-left",
  "bgmNotes": "Minimalist electric piano, 72 BPM",
  "coverPrompt": "...",
  "themeSong": {
    "title": "同名歌曲名",
    "styleTags": "Acoustic chamber folk-rock...",
    "lyrics": "[Verse 1]\n...",
    "durationSec": 219.88,
    "sunoUrl": "https://suno.com/song/..."
  },
  "files": {
    "audio": "audio.mp3",
    "cover": "cover.png",
    "transcript": "transcript.json",
    "themeSong": "theme-song.mp3"
  }
}
```

### 2.2 `dist/transcript.json`

```json
{
  "slug": "ep-01-human-agent-boundary",
  "durationSec": 39.2,
  "chapters": [
    {
      "id": "S01",
      "title": "开场：被接管的执行层",
      "start": 2.0,
      "end": 14.5,
      "paragraphs": [
        {
          "id": "S01-P01",
          "sentences": [
            {
              "id": "S01-P01-01",
              "text": "完整句子文本。",
              "start": 2.0,
              "end": 5.4,
              "words": [
                { "w": "完", "s": 2.0, "e": 2.3 }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### 2.3 `SourceCode/web/public/data/catalog.json`

由 `sync-site.mjs` 自动汇总生成：

```json
{
  "generatedAt": "2026-11-26T09:00:00.000Z",
  "site": { "...来自 site.json" },
  "columns": [],
  "episodes": [
    {
      "slug": "...",
      "episodeNumber": 1,
      "title": "...",
      "column": "",
      "summary": "...",
      "publishedAt": "2026-11-26",
      "createdAt": "2026-11-26T15:16:49+08:00",
      "durationSec": 39.2,
      "chapterCount": 3,
      "feishuUrl": "",
      "isDemo": true,
      "audioUrl": "/media/ep-01-human-agent-boundary/audio.wav",
      "coverUrl": "/media/ep-01-human-agent-boundary/cover.svg",
      "coverHdUrl": "/media/ep-01-human-agent-boundary/cover-hd.webp",
      "coverSignatureCorner": "bottom-left",
      "transcriptUrl": "/media/ep-01-human-agent-boundary/transcript.json",
      "themeSong": {
        "title": "同名歌曲名",
        "audioUrl": "/media/ep-01-human-agent-boundary/theme-song.mp3",
        "audioBytes": 3500000,
        "durationSec": 219.88,
        "styleTags": "...",
        "lyrics": "...",
        "lyricTimings": [[16.12, 20.7], [20.7, 26.38]],
        "sunoUrl": "https://suno.com/song/..."
      }
    }
  ]
}
```

> 说明：
> - `publishedAt`（`YYYY-MM-DD`）与可选字段 `createdAt`（北京时间 ISO 8601，如 `2026-12-09T17:23:43+08:00`）统一以对应飞书知识库文章的原始创建时间（`obj_create_time` / `node_create_time`）为依据，由 `pull-feishu.mjs` 自动拉取写入，并由 `sync-site.mjs` 透出至 `catalog.json` 与 `rss.xml`。
> - 可选字段 `coverSignatureCorner`（合法值 `'bottom-right' | 'bottom-left'`）用于按单集油画构图指定高清灯箱与熄灯听画内前端矢量画角落款的角位；缺省或非法值时 `sync-site.mjs` 静默省略，前端默认落在右下角（`'bottom-right'`），完全向后兼容既有单集。
> - 若某单集暂无本地 `dist/theme-song.mp3` 但保留 `episode.json` 中的 `themeSong` 歌词元数据，则 `sync-site.mjs` 仍透出 `themeSong` 对象并将 `audioUrl` 设为空字符串 `""`、`audioBytes` 设为 `0`；前端据此呈现歌词与原生提示「这个节目暂没有音乐表达」。

可在单集 `assets/theme-song-timeline.json` 为最终录音附上时间轴（由 `node SourceCode/pipeline/align-theme-song.mjs --slug <slug>` 自动生成并校验），文件包含最终 `dist/theme-song.mp3` 的 `audioSha256`、录音对应的 `lyrics` 及 `lyricTimings`。后一项按歌词行填写 `[起始秒, 结束秒]`，跳过空行和独立的方括号段标。时间范围按播放顺序排列，允许片头、间奏和片尾留白。同步时仅在音频校验和一致、行数和时间范围有效的情况下发布这份歌词和时间轴。其余情况显示单集元数据中的静态歌词。

## 3. 音频混音链（`mix-episode.mjs`）

1. 按 `site.json` 的 `slogans` 配置检查 `SourceCode/config/audio/intro.wav`、`outro.wav` 是否存在：第 1 场前依次插入 `introPad`（默认 `2.5s`）→ 片头 Slogan → `sloganGap`（默认 `0.8s`），场间插入 `sceneGap`（默认 `1.2s`），末场后依次保留 `sloganGap` → 片尾 Slogan → `outroPad`（默认 `4.0s`）；`timeline.mjs` 同步将首尾 Slogan 偏移计入 `transcript.json`，而文稿正文保持纯粹不写入 Slogan。
2. 所有场次 `S*.wav` 与首尾 Slogan 母版重采样到 `48kHz stereo` 拼成语音主干轨 `[voice_raw]`。
3. 若提供 BGM：探测 BGM 实际时长后，短于全集总长时以独立输入流配合 `acrossfade=d=3:c1=tri:c2=tri` 平滑交叉拼接并裁切至总长（规避 FFmpeg 单输入 `asplit` 接 `acrossfade` 提前截断），应用 `highpass=f=80,lowpass=f=8500` 为人声让出频段，加上片头淡入与片尾淡出，再通过柔和长释放 RMS `sidechaincompress`（`ratio=2.2`、`attack=200ms`、`release=3500ms`）由语音主干轨平滑压低 BGM，避免句间/段间短停顿触发抽吸感，仅在片头与片尾自然浮起。
4. 语音轨与 ducking 后 BGM 混音并经过 `alimiter=limit=0.95` 防削波，编码为 `audio.mp3`；如存在 `assets/theme-song.{mp3,m4a,wav}` 则复制或转码为 `dist/theme-song.mp3`（`192k`）。

## 4. 媒体托管切换（Cloudflare Pages → R2）

当前默认将音频与封面同步至 `SourceCode/web/public/media/<slug>/` 随静态站一起发布（单文件需小于 Cloudflare Pages 的 `25 MB` 限制）。

后续音频数量增多或单集体积增大时，只需：
1. 将 `SourceCode/web/public/media/` 上传至 Cloudflare R2 存储桶并绑定域名（如 `https://media.being.net.ai`）。
2. 同步或构建时传入 `--media-base-url https://media.being.net.ai`，或设置环境变量 `VITE_MEDIA_BASE_URL=https://media.being.net.ai`。
3. 前端所有音视频/封面/字幕路径通过 `resolveMediaUrl()` 自动拼接，无需改动任何页面组件。

<!-- BEGIN_BWF_DESIGN_STATE -->

```yaml
version: 1.0.5
changelog:
  - date: "2026-11-30"
    proposal: "0007"
    type: Type-A
    summary: 归档合并 proposal-0007
  - date: "2026-12-01"
    proposal: "0009"
    type: Type-B
    summary: 归档合并 proposal-0009
  - date: "2026-12-06"
    proposal: "0012"
    type: Type-B
    summary: 归档合并 proposal-0012
  - date: "2026-12-15"
    proposal: "0020"
    type: Type-B
    summary: 归档合并 proposal-0020
  - date: "2026-12-20"
    proposal: "0021"
    type: Type-B
    summary: 归档合并 proposal-0021
```

<!-- END_BWF_DESIGN_STATE -->
