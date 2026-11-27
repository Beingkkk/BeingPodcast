# BeingPodcast 系统架构与数据契约

## 1. 系统边界

仓库采用「离线生产管线 + 纯静态官网」架构：

- **生产侧（`SourceCode/pipeline/`）**：纯 Node ESM 脚本，串联本机已配置的四个全局技能：
  - `feishu-wiki`：拉取飞书知识库文章与插图（同时支持 `prepare-script.mjs --from <file>` 直接传入本地原文）。
  - `being-tts`：基于 `Qwen3-TTS-12Hz-1.7B-Base` 逐句合成 Being 音色，并用 `faster-whisper` 生成词级时间轴；长文章由 `buildContinuousScript()` 内部自动透明切块，对作者无感。
  - `gemini-aigc`：生成 1:1 单集封面与契合情绪的纯音乐 BGM（生成前先确认费用与参数）。
  - `cloudflare-deploy`：将 `SourceCode/web/dist` 发布到独立 Cloudflare Pages 项目 `being-podcast`。
- **展示侧（`SourceCode/web/`）**：纯白黑白暗房风的一页式纯静态单页应用（桌面端取消横贯顶栏，左栏设放大电台铭牌 + 专栏/文章列表，右侧搭载无灯具自由丁达尔空气光柱与穿光显影浮尘、物理弹簧拉绳盲听开关、3D 声场粒子光幕与霞鹜文楷通透连续文稿；切换单集默认静默预加载，不自动播放；手机竖屏通过轻量浮栏呼出抽屉式节目单），读取 `/data/catalog.json` 与每集的 `/media/<slug>/transcript.json` 实现连续文稿实时跟踪、点击跳播与检索。

## 2. 数据契约

### 2.1 `SourceCode/episodes/<slug>/episode.json`

```json
{
  "slug": "ep-01-human-agent-boundary",
  "episodeNumber": 1,
  "title": "当 Agent 接手执行，人还剩下哪些不可让渡的判断？",
  "column": "human-society",
  "summary": "200 字以内单集导语",
  "publishedAt": "2026-11-26",
  "durationSec": 39.2,
  "chapterCount": 3,
  "feishuUrl": "https://xxx.feishu.cn/wiki/...",
  "isDemo": false,
  "status": "published",
  "bgmNotes": "Minimalist electric piano, 72 BPM",
  "coverPrompt": "...",
  "files": {
    "audio": "audio.mp3",
    "cover": "cover.png",
    "transcript": "transcript.json"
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
  "columns": [ "...来自 columns.json" ],
  "episodes": [
    {
      "slug": "...",
      "episodeNumber": 1,
      "title": "...",
      "column": "human-society",
      "summary": "...",
      "publishedAt": "2026-11-26",
      "durationSec": 39.2,
      "chapterCount": 3,
      "feishuUrl": "",
      "isDemo": true,
      "audioUrl": "/media/ep-01-human-agent-boundary/audio.wav",
      "coverUrl": "/media/ep-01-human-agent-boundary/cover.svg",
      "transcriptUrl": "/media/ep-01-human-agent-boundary/transcript.json"
    }
  ]
}
```

## 3. 音频混音链（`mix-episode.mjs`）

1. 在第 1 场前插入 `introPad`（默认 `2.5s`），场间插入 `sceneGap`（默认 `1.2s`），末场后保留 `outroPad`（默认 `4.0s`）。
2. 所有场次 `S*.wav` 重采样到 `48kHz stereo` 拼成语音主干轨 `[voice]`。
3. 若提供 BGM：循环铺满全集时长，应用 `highpass=f=80,lowpass=f=8500` 为人声让出频段，加上片头淡入与片尾淡出，再通过 `sidechaincompress` 由语音主干轨动态压低 BGM（说话时自动下沉，停顿与片头片尾自然浮起）。
4. 语音轨与 ducking 后 BGM 混音并经过 `alimiter=limit=0.95` 防削波，编码为 `audio.mp3`。

## 4. 媒体托管切换（Cloudflare Pages → R2）

当前默认将音频与封面同步至 `SourceCode/web/public/media/<slug>/` 随静态站一起发布（单文件需小于 Cloudflare Pages 的 `25 MB` 限制）。

后续音频数量增多或单集体积增大时，只需：
1. 将 `SourceCode/web/public/media/` 上传至 Cloudflare R2 存储桶并绑定域名（如 `https://media.being.net.ai`）。
2. 同步或构建时传入 `--media-base-url https://media.being.net.ai`，或设置环境变量 `VITE_MEDIA_BASE_URL=https://media.being.net.ai`。
3. 前端所有音视频/封面/字幕路径通过 `resolveMediaUrl()` 自动拼接，无需改动任何页面组件。
