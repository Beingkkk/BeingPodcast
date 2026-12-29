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
      "audioUrl": "/media/ep-01-human-agent-boundary/audio.mp4?v=xxxxxxxx",
      "coverSmUrl": "/media/ep-01-human-agent-boundary/cover-sm.webp?v=xxxxxxxx",
      "coverUrl": "/media/ep-01-human-agent-boundary/cover.webp?v=xxxxxxxx",
      "coverHdUrl": "/media/ep-01-human-agent-boundary/cover-hd.webp?v=xxxxxxxx",
      "ogImageUrl": "/media/ep-01-human-agent-boundary/og.jpg?v=xxxxxxxx",
      "coverSignatureCorner": "bottom-left",
      "transcriptUrl": "/media/ep-01-human-agent-boundary/transcript.json?v=xxxxxxxx",
      "themeSong": {
        "title": "同名歌曲名",
        "audioUrl": "/media/ep-01-human-agent-boundary/theme-song.mp4?v=xxxxxxxx",
        "audioBytes": 3000000,
        "durationSec": 219.88,
        "signatureLine": "副歌代表词句",
        "tempoLabel": "90 BPM",
        "hasLyrics": true,
        "hasTimedLyrics": true,
        "lyricsUrl": "/media/ep-01-human-agent-boundary/lyrics.json?v=xxxxxxxx"
      }
    }
  ]
}
```

> 说明：
> - `publishedAt`（`YYYY-MM-DD`）与可选字段 `createdAt`（北京时间 ISO 8601，如 `2026-12-09T17:23:43+08:00`）统一以对应飞书知识库文章的原始创建时间（`obj_create_time` / `node_create_time`）为依据，由 `pull-feishu.mjs` 自动拉取写入，并由 `sync-site.mjs` 透出至 `catalog.json` 与 `rss.xml`。
> - 可选字段 `coverSignatureCorner`（合法值 `'bottom-right' | 'bottom-left'`）用于按单集油画构图指定高清灯箱与熄灯听画内前端矢量画角落款的角位；缺省或非法值时 `sync-site.mjs` 静默省略，前端默认落在右下角（`'bottom-right'`），完全向后兼容既有单集。
> - 若某单集暂无本地 `dist/theme-song.mp3` 但保留 `episode.json` 中的 `themeSong` 歌词元数据，则 `sync-site.mjs` 仍透出 `themeSong` 对象并将 `audioUrl` 设为空字符串 `""`、`audioBytes` 设为 `0`；前端据此呈现歌词与原生提示「这个节目暂没有音乐表达」。
> - 为避免 `catalog.json` 随单集增多线性膨胀，`sync-site.mjs` 将每期全量歌词、逐行时间轴与 `styleTags` 外置为 `/media/<slug>/lyrics.json?v=xxxxxxxx`，目录仅保留 `signatureLine`、`tempoLabel`、`hasLyrics`、`hasTimedLyrics` 与 `lyricsUrl`；前端通过 `useEpisodeLyrics`（24 期有界 LRU 缓存与请求去重）在单篇页与音乐激活态按需拉取，并保持旧内联字段向后兼容。

可在单集 `assets/theme-song-timeline.json` 为最终录音附上时间轴（由 `node SourceCode/pipeline/align-theme-song.mjs --slug <slug>` 自动生成并校验），文件包含最终 `dist/theme-song.mp3` 的 `audioSha256`、录音对应的 `lyrics` 及 `lyricTimings`。后一项按歌词行填写 `[起始秒, 结束秒]`，跳过空行和独立的方括号段标。时间范围按播放顺序排列，允许片头、间奏和片尾留白。同步时仅在音频校验和一致、行数和时间范围有效的情况下发布这份歌词和时间轴。其余情况显示单集元数据中的静态歌词。

## 3. 音频混音链（`mix-episode.mjs`）

1. **混音前非破坏性广播级人声母带（`SourceCode/pipeline/lib/voice-master.mjs`，默认开启）**：在送入 FFmpeg 前，按 `tts/S*.meta.json` 句级边界对每场 `tts/S*.wav` 依次执行 65 Hz 零相位高通 → 识别 `clone.py` 拼接数字静音缝逐子段对齐 → 静音谷温和意群均衡（保留 `±0.6 dB` 死区与句尾 `-0.3 dB` 自然落势，110 ms 余弦平滑，零字中抽风）→ K-Weighted 光学式慢速 RMS 压缩（`ratio=2.3`、`attack=28ms`、`release=220ms`）+ 5 ms 透明前瞻峰值限幅（`-1.0 dBFS`）与逐句相对门控 `-15.6 LUFS` 锁定（等效全站 active `-16.3 LUFS`，衔接片头/片尾 Slogan 与 EP03/EP07 标杆）。母带产物写入临时目录并在混音结束后自动清理，原始 `tts/S*.wav` 零覆写、逐样本等长且反复重混绝对幂等；可通过 CLI `--voice-master` / `--no-voice-master` / `--voice-lufs <num>` 或 `episode.json` 可选 `mixOptions.voiceMaster` / `mixOptions.voiceTargetLufs` / `mixOptions.voiceCeilingDbfs` 覆写（CLI 优先级高于 `episode.json`）。
2. 按 `site.json` 的 `slogans` 配置检查 `SourceCode/config/audio/intro.wav`、`outro.wav` 是否存在：第 1 场前依次插入 `introPad`（默认 `2.5s`）→ 片头 Slogan → `sloganGap`（默认 `0.8s`），场间插入 `sceneGap`（默认 `1.2s`），末场后依次保留 `sloganGap` → 片尾 Slogan → `outroPad`（默认 `4.0s`）；`timeline.mjs` 同步将首尾 Slogan 偏移计入 `transcript.json`，而文稿正文保持纯粹不写入 Slogan。
3. 所有母带化场次 WAV 与首尾 Slogan 母版重采样到 `48kHz stereo` 拼成语音主干轨 `[voice_raw]`。
4. 若提供 BGM：探测 BGM 实际时长后，短于全集总长时以独立输入流配合 `acrossfade=d=3:c1=tri:c2=tri` 平滑交叉拼接并裁切至总长（规避 FFmpeg 单输入 `asplit` 接 `acrossfade` 提前截断），应用 `highpass=f=80,lowpass=f=8500` 为人声让出频段，加上片头淡入与片尾淡出，再通过柔和长释放 RMS `sidechaincompress`（`ratio=2.2`、`attack=200ms`、`release=3500ms`）由语音主干轨平滑压低 BGM，避免句间/段间短停顿触发抽吸感，仅在片头与片尾自然浮起。
5. 语音轨与 ducking 后 BGM 混音并经过 `alimiter=limit=0.95` 防削波，编码为 `audio.mp3`；如存在 `assets/theme-song.{mp3,m4a,wav}` 则复制或转码为 `dist/theme-song.mp3`（`192k`）。`sync-site.mjs` 同步至 Web 静态目录时自动通过 `audio-optimize.mjs` 转码为 `+faststart` 的轻量 AAC-LC 音频型 `.mp4`（朗读 `64k` / 原声 `96k`，`_headers` 为 `/media/*.mp4` 显式声明 `Content-Type: audio/mp4`；禁用 `.m4a` 以确保命中 Cloudflare 默认边缘缓存与 `HTTP 206` 字节分段），保留单集 `dist/*.mp3` 母版与歌词 SHA-256 时间轴校验不受影响。

## 4. 媒体托管切换（Cloudflare Pages → R2）

当前默认将音频与封面同步至 `SourceCode/web/public/media/<slug>/` 随静态站一起发布（单文件需小于 Cloudflare Pages 的 `25 MB` 限制）。

后续音频数量增多或单集体积增大时，只需：
1. 将 `SourceCode/web/public/media/` 上传至 Cloudflare R2 存储桶并绑定域名（如 `https://media.being.net.ai`）。
2. 同步或构建时传入 `--media-base-url https://media.being.net.ai`（即使加 `--skip-copy` 也会自动计算 8 位内容哈希 `?v=`），或设置环境变量 `VITE_MEDIA_BASE_URL=https://media.being.net.ai`。
3. 前端所有音视频/封面/字幕路径通过 `resolveMediaUrl()` 自动拼接，无需改动任何页面组件。

## 5. 缓存分层契约、渲染性能基线与发布前自动门禁（防复发硬约束）

为彻底杜绝线上「缓存太久 / 发版黑屏」与「移动端 / 高刷屏卡顿」老毛病复发，以下契约由 `SourceCode/pipeline/lib/deploy-preflight.mjs`、`pipeline.test.mjs` 与 `e2e/perf-loading.spec.ts` 联合自动守护：

### 5.1 Cloudflare Pages 分层缓存与发版自愈契约

1. **`_headers` 防逗号拼接规则**：Cloudflare Pages 对多条命中规则默认逗号合并 `Cache-Control`。全站统一以顶层 `/*` 兜底 `public, max-age=0, must-revalidate`（覆盖所有现有与新增 SPA 路由及尾斜杠变体）；后续每个覆盖 `Cache-Control` 的规则块（`/assets/*`、`/fonts/*`、`/media/*`、`/data/*`、`/rss.xml`、图标与 OG）及对应子目录 `/{assets,fonts,media}/404.html` 均必须先写 `! Cache-Control`（`!` 后严格单空格，否则触发 Cloudflare 400 错误 `100324`）再设新值。
2. **原生 SPA 回落与静态资源真 404**：`dist/` 根目录禁止存在 `404.html`（确保原生 SPA 路由 200 返回 `index.html` 且无 308 重定向）；`vite.config.ts` 的 `closeBundle` 在 `dist/{assets,fonts,media}/` 自动写入最小 `404.html`（配 `Cache-Control: no-store`）并剔除 `dist/fonts/manifest.json`，阻断缺失旧哈希资源返回 `200 text/html` 污染 `immutable` 缓存。
3. **双层版本指纹穿透**：
- `sync-site.mjs` 为全部媒体、字幕、外置歌词与单集分享名片（`audioUrl`、`coverSmUrl`、`coverUrl`、`coverHdUrl`、`ogImageUrl`、`transcriptUrl`、`themeSong.audioUrl`、`themeSong.lyricsUrl`）附加 8 位内容 SHA-256 `?v=<hash>`（含 `--skip-copy` 模式），并基于 `SourceCode/web/.cache/sync-media-cache.json` 执行按资产增量复用（支持 `--force` 强制全量重建）；
- `vite.config.ts` 在构建期计算 `public/data/catalog.json` 的 8 位 SHA-256，同步注入 `<link rel="preload" href="/data/catalog.json?v=...">` 与编译期常量 `__CATALOG_VERSION__`（及可选 `site.json` 的 `cfAnalyticsToken` 条件注入 Cloudflare Web Analytics `beacon.min.js`），并在 `closeBundle` 为每期输出平铺静态入口 `dist/episode/<slug>.html`（利用 Cloudflare Pages Pretty URLs 直接 `200` 命中且零 `308` 尾斜杠重定向，精准替换当期 OG meta 与当期封面 preload），100% 穿透微信 WebView、移动 Safari bfcache 与代理缓存且不产生重复请求。
4. **长驻旧标签页分包 404 自愈**：`main.tsx` 同时监听 `vite:preloadError` 与动态 `import()` 的 `unhandledrejection`（兼容 Safari / Firefox），配合 `App.tsx` 根级 `AppErrorBoundary` 执行带 10 秒防循环冷却的单次自动刷新，避免发版瞬间出现白屏或黑屏卡死。

### 5.2 前端渲染与内存性能红线

1. **同源图片零重复下载**：离屏像素采样与烘焙（`blurBackdrop.ts`、`coverPalette.ts`、`VortexPortalCanvas.tsx`、`RakingLightCanvas.tsx`、`quotePostcard.ts`）仅在跨域 URL 时附加 `crossOrigin = 'anonymous'`，同源路径严禁设置 CORS 属性，防止浏览器缓存槽分裂导致封面双倍下载。
2. **后台与交互 Canvas 帧率 / DPR / 休眠铁律**：
   - `ApertureBackdrop` 全屏柔焦背景 Canvas 封顶 `dpr <= 1`、桌面帧率封顶 `<= 30fps`，移动端绘制首帧静态光影与浮尘后自动停止连续 `rAF` 重绘并跳过亚麻织纹像素循环，避免底层刷新触发上层 `backdrop-blur` 高斯模糊重算；全屏弹层（灯箱 / 熄灯听画 / 黑胶 B 面 / 关于 / 硬币）打开或 `document.hidden` 时立即停帧；
   - `RhythmLightStage` 封顶 `dpr <= 1.5`（移动 `<= 1`）、桌面 `<= 60fps` / 移动 `<= 30fps`，宽幅光海与光环使用预烘焙离屏 Sprite，禁止每帧创建大量渐变与全画布 `fillRect`；
   - `RakingLightCanvas`（灯箱掠射侧光）、`CinemaPointerPlayground`、`CraftVinylDisc` 在指针静止收敛、空闲或 `document.hidden` 时必须自动停止 `rAF` 休眠，零后台空转；移动端不挂载桌面指针彩蛋画布、不烘焙 hover 专属纹理、不预热或加载 WebGL 转场分包，并禁用固定浮层的移动实时 `backdrop-blur-xl`；
   - `PlayerContext` 在移动端跳过 `AudioContext.createMediaElementSource` 接管与同源 `crossOrigin`，直走系统原生硬件流媒体管线（律动自动走时间轴包络降级）；
   - 交互高频反馈（如 `ApertureDialRail` 刻度波峰）必须使用纯 GPU `transform: scaleY` + `rAF` / ref，严禁在 `pointermove` 内触发 React 全组件重渲染或 CSS `height` 布局回流；封面切换严禁动画化非合成 `filter`。
3. **字体静态多片子集与有界内存**：`font-optimize.mjs`（`static-chunks-v3`）剥离源码注释字符，使用 `fontTools.varLib.instancer` 将可变字体固化为静态单字重轮廓并拆分为「封顶首屏核心字集 `editorial`（仅 UI + 最新 12 期篇名 / 歌名 + 最新 1 期代表句，唯一 `preload`）」与「按字频分层的多个互斥正文扩展切片 `editorialChunks`（每片 `<= 60 KB`，不 `preload`，`@font-face` 外置为非阻塞 `/fonts/editorial-chunks.<hash>.css`）」，同时写入完整全站 `charsHash` 与 `stale` 状态；模块级缓存 `Map` 统一设有界容量上限（文稿与歌词 LRU 上限 24 期，离屏烘焙优先 `toBlob` + `URL.createObjectURL` 并在 LRU 淘汰时 `revokeObjectURL`）。

### 5.3 发布前自动架构门禁（`deploy-preflight.mjs`）

`deploy.mjs` 在构建后、上传 Cloudflare Pages 前强制执行 `runDeployPreflight()`（也可随时单独运行 `node SourceCode/pipeline/lib/deploy-preflight.mjs`），任一不通过即阻断发版：

1. 校验 `cfProject` 有效且绝不为保留主站 `being-site`；
2. 校验无根目录 `dist/404.html`、存在 `dist/{assets,fonts,media}/404.html` 且不存在外泄的 `dist/fonts/manifest.json`；
3. 解析校验 `dist/_headers` 顶层 `/*`、`/data/*`、`/rss.xml`、子目录 `404.html` 的 `no-store`、`/media/*.mp4` 的 `! Content-Type` + `Content-Type: audio/mp4` 与全部 `! Cache-Control` 单空格防拼接语法；
4. 校验 `dist/index.html` 零外部字体 CDN、无废弃 `IBM Plex Mono` 声明、不预加载任何正文扩展字体切片、正确引用外置 `editorial-chunks.<hash>.css`，且 preload 与入口 JS 中的 `catalog.json?v=` 与实际文件 SHA-256 完全一致；
5. 校验 `catalog.json` 体积（预警 `100 KB` / 红线 `150 KB`）、禁止重复内联已外置的全量歌词与时间轴、全部媒体与 `lyricsUrl` / `ogImageUrl` 带 8 位内容哈希且与 `dist/` 物理文件逐一匹配、移动端封面 `cover-sm.webp <= 110 KB`、桌面封面 `cover.webp <= 260 KB`、单集 OG 分享图 `og.jpg <= 180 KB`；
6. 校验全站 `dist/og-cover.png` 与每期平铺静态入口 `dist/episode/<slug>.html` 齐全（阻断目录式 `dist/episode/<slug>/index.html` 防止 `308` 跳转）、当期 `og:*` 与封面 preload 准确；若 `site.json` 配置了 `cfAnalyticsToken`，校验首页与全部单集静态页均恰好注入 1 次 `beacon.min.js`；
7. 校验 Web 音频容器与码率红线（禁用不命中 Cloudflare 默认边缘缓存的 `.m4a` 后缀；朗读平均码率 `<= 96 kbps`、原声曲平均码率 `<= 144 kbps`），杜绝因缺 `ffmpeg` 静默回退导致高码率或不可缓存音频上线；
8. 校验自托管中文字体 `charsHash` 与全站实时字符集（含外置 `lyrics.json`）一致、`stale !== true`，核心包与全部分片物理文件齐全且满足体积水位（核心包预警 `105 KB` / 红线 `120 KB`，单扩展切片预警 `52 KB` / 红线 `60 KB`）；
9. 校验 `dist/` 全部文件均低于 Cloudflare Pages `25 MiB` 单文件上限，并在 `episodes.length >= 24` 或 `dist/media/ >= 200 MiB` 时输出 P2 / P3 扩容水位预警。

### 5.4 本地断点续听与管理者流量观测契约

- **本地断点续听（`SourceCode/web/src/lib/playbackStorage.ts` + `PlayerContext.tsx`）**：统一收口至单键 `being_podcast_playback_v1`（所有 `localStorage` 读写包在 `try/catch` 中兼容无痕模式），仅持久化各期朗读（`narration`）断点（最多 50 期 LRU）与听众偏好（`playbackRate`、`musicLoopMode`、`volume`），原声音乐（`music`）不跨刷新续播。播放中每 4 秒节流写盘，暂停、拖动、切后台（`visibilitychange` / `pagehide`）即时落盘；前 5 秒不记断点，距结尾 15 秒内 / 进度 `>= 96%` / 完播自动清零；冷恢复续播微退 2 秒接上语境，且全程严守首屏零音频预加载与绝不自动 `play()` 铁律。
- **Cloudflare Web Analytics 与对话式查数（`SourceCode/pipeline/analytics-report.mjs`）**：通过 `site.json` 可选公开字段 `cfAnalyticsToken` 在生产构建期条件注入带 `defer` 的 `beacon.min.js`（`spa: true`，本地开发与未配置测试零外网请求；切勿与 Pages 后台自动注入同时开启）；管理者可随时运行 `node SourceCode/pipeline/analytics-report.mjs --days 7`（经 Cloudflare GraphQL Analytics API 查询 `rumPageloadEventsAdaptiveGroups` 与 `rumWebVitalsEventsAdaptiveGroups` 并自动映射中文篇名，读取 `~/.env` 的 `CFK_ANALYTICS_TOKEN || CFK_TOKEN`）。

## 6. 大容量扩容框架与冗余水位契约（10 → 500 期演进蓝图）

为保障 EP 数量从个位数持续增长至数百期时，首屏加载、单集阅读与听歌体验仍与早期持平，全站遵循「**热路径恒定 O(1)、冷热数据物理分离、按水位分期触发**」的五层扩容框架（不提前堆叠复杂设施，但将契约边界与预警水位一次留足）：

### 6.1 五层扩容架构边界

1. **字体层（核心封顶 + 多片按需 `unicode-range`）**：
   - 首屏唯一 `preload` 的核心子集（`core.woff2`）只收纳全站固定 UI 文案、站点与分辑元信息、**最新 12 期**标题与歌名及**最新 1 期**代表词句，体积永久封顶（预警 `105 KB` / 红线 `120 KB`，9 期实测 `101 KB`），不再随历史总期数线性增长；
   - 其余正文与歌词汉字按字频 / 区间拆分为多个 `30--55 KB` 独立 WOFF2 切片（单片红线 `<= 60 KB`，严禁 `preload`），切片的 `@font-face` 规则外置为带内容指纹的 `/fonts/editorial-chunks.<hash>.css`（以非阻塞方式接入），防止 `index.html` 体积随字库同步膨胀。
2. **数据契约层（L1 轻索引 / L2 单集按需载荷 / L3 远期分片预留）**：
   - **L1 轻索引 `catalog.json`（目标 `<= 1.2 KB / 期`）**：仅保留列表、游标、色谱与起播所需的最小字段；将全量 `lyrics`、`lyricTimings` 与长段 Suno `styleTags` 移出目录，改为构建期预提轻量字段 `signatureLine`、`tempoLabel`（如 `90 BPM`）、`hasLyrics`、`hasTimedLyrics` 与带 8 位指纹的 `lyricsUrl`；
   - **L2 单集按需载荷 `/media/<slug>/`**：与 `transcript.json` 对称新增 `/media/<slug>/lyrics.json?v=<hash>`，前端经统一有界 LRU Hook（上限 24 期）仅在单篇页或音乐激活态按需拉取，守住首页静默首屏零拉取基线并保持旧字段向后兼容；
   - **L3 远期目录分片（预留，200+ 期启用）**：保留在 `useCatalog` 入口拆分为 `catalog-latest.json`（最新 30 期首屏）+ `catalog-archive-<year>.json`（按年懒加载）的演进位。
3. **UI 与交互渲染层（视窗化 DOM + 可检索逛展）**：
   - **首页徕卡对焦环（`ApertureDialRail`）**：突破 20--25 期后将全量 `8 × N` 个 `will-change-transform` 细刻度 DOM 升级为轻量单画布 / 背景刻度 + 视窗内槽位窗口化，并补充快速选篇入口；
   - **展墙与光谱索引（`WorldsGalleryPage` / `GallerySpectrumBar`）**：24 期以上启用首屏分批挂载（首屏 18--24 张、触底递增）、顶栏轻量本地搜索与分辑筛选（`columns.json`），光谱条由逐篇色块切换为画廊色系聚类（6 组主色域）或横向单行可滚色带，避免折行挤压画墙。
4. **媒体构建与托管层（增量同步 + Pages / R2 解耦）**：
   - **`sync-site.mjs` 增量缓存**：按每期源文件指纹缓存已优化的三档封面、`coverPalette` 与 AAC `.mp4` 产物（缓存元信息存于 `SourceCode/web/.cache/`，不进入 `public/` 与 `dist/`，支持 `--force` 强制全量重建），使发新期本地同步耗时从 `O(N)` 降为 `O(1)`；
   - **Pages / R2 物理分离**：站点壳与目录留驻 Cloudflare Pages；当 `dist/media/` 超过 200--250 MB（约 35--40 期）时，启用既有 `--media-base-url` / `VITE_MEDIA_BASE_URL` 切换至 R2 托管并配跨域 CORS。
5. **容量水位与双档预警门禁（`deploy-preflight.mjs`）**：
   - 建立「**80% 黄灯预警（warning 不阻断）+ 100% 红灯阻断（error 拦截发版）**」机制，每次构建显式汇报扩容余量，提前 10 期暴露瓶颈。

### 6.2 水位阈值与三期落地路线

| 阶段 | 触发水位 | 核心交付范围 | 容量冗余目标 | 当前状态 |
|---|---|---|---|---|
| **第一期（P1 · 底座扩容）** | EP10 前（当前 9 期字体已达 303 / 320 KB） | 字体核心封顶 + 多片按需 + 外置切片 CSS；`catalog.json` 拆 `lyrics.json`；`sync-site.mjs` 增量缓存；`deploy-preflight.mjs` 双档水位门禁 | 10 → 50 期无感更新 | 已落地（`proposal-0031`） |
| **第二期（P2 · 逛展扩容）** | 达到 24 期（门禁黄灯提示） | `ApertureDialRail` 刻度轻量化与窗口化；`/worlds` 分批渲染、本地检索与色谱色系聚类 | 50 → 150 期顺滑逛展 | 预留待触发 |
| **第三期（P3 · 存储与索引扩容）** | `dist/media/` >= 200 MB（约 35--40 期）或 200+ 期 | 大媒体迁至 Cloudflare R2 增量同步；200+ 期启用 `catalog-latest` + 按年分片 | 150 → 500+ 期平稳扩展 | 预留待触发 |

<!-- BEGIN_BWF_DESIGN_STATE -->

```yaml
version: 1.0.9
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
  - date: "2026-12-20"
    proposal: "0023"
    type: Type-B
    summary: 归档合并 proposal-0023
  - date: "2026-12-20"
    proposal: "0027"
    type: Type-D
    summary: 归档合并 proposal-0027
  - date: "2026-12-20"
    proposal: "0028"
    type: Type-D
    summary: 归档合并 proposal-0028
  - date: "2026-12-22"
    proposal: "0029"
    type: Type-B
    summary: 归档合并 proposal-0029
```

<!-- END_BWF_DESIGN_STATE -->
