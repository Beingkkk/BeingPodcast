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
      "coverSignatureCorner": "bottom-left",
      "transcriptUrl": "/media/ep-01-human-agent-boundary/transcript.json?v=xxxxxxxx",
      "themeSong": {
        "title": "同名歌曲名",
        "audioUrl": "/media/ep-01-human-agent-boundary/theme-song.mp4?v=xxxxxxxx",
        "audioBytes": 3000000,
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

1. **混音前非破坏性广播级人声母带（`SourceCode/pipeline/lib/voice-master.mjs`，默认开启）**：在送入 FFmpeg 前，按 `tts/S*.meta.json` 句级边界对每场 `tts/S*.wav` 依次执行 65 Hz 零相位高通 → 识别 `clone.py` 拼接数字静音缝逐子段对齐 → 静音谷温和意群均衡（保留 `±0.6 dB` 死区与句尾 `-0.3 dB` 自然落势，110 ms 余弦平滑，零字中抽风）→ K-Weighted 光学式慢速 RMS 压缩（`ratio=2.3`、`attack=28ms`、`release=220ms`）+ 5 ms 透明前瞻峰值限幅（`-1.0 dBFS`）与逐句相对门控 `-15.6 LUFS` 锁定（等效全站 active `-16.3 LUFS`，衔接片头/片尾 Slogan 与 EP03/EP07 标杆）。母带产物写入临时目录并在混音结束后自动清理，原始 `tts/S*.wav` 零覆写、逐样本等长且反复重混绝对幂等；可通过 CLI `--no-voice-master` / `--voice-lufs <num>` 或 `episode.json` 可选 `mixOptions.voiceMaster` / `mixOptions.voiceTargetLufs` 覆写。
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
   - `sync-site.mjs` 为全部媒体与字幕（`audioUrl`、`coverUrl`、`coverHdUrl`、`transcriptUrl`、`themeSong.audioUrl`）附加 8 位内容 SHA-256 `?v=<hash>`（含 `--skip-copy` 模式）；
   - `vite.config.ts` 在构建期计算 `public/data/catalog.json` 的 8 位 SHA-256，同步注入 `<link rel="preload" href="/data/catalog.json?v=...">` 与编译期常量 `__CATALOG_VERSION__`，由 `useCatalog.ts` 以同源精准匹配 URL 拉取，100% 穿透微信 WebView、移动 Safari bfcache 与代理缓存且不产生重复请求。
4. **长驻旧标签页分包 404 自愈**：`main.tsx` 同时监听 `vite:preloadError` 与动态 `import()` 的 `unhandledrejection`（兼容 Safari / Firefox），配合 `App.tsx` 根级 `AppErrorBoundary` 执行带 10 秒防循环冷却的单次自动刷新，避免发版瞬间出现白屏或黑屏卡死。

### 5.2 前端渲染与内存性能红线

1. **同源图片零重复下载**：离屏像素采样与烘焙（`blurBackdrop.ts`、`coverPalette.ts`、`VortexPortalCanvas.tsx`、`RakingLightCanvas.tsx`、`quotePostcard.ts`）仅在跨域 URL 时附加 `crossOrigin = 'anonymous'`，同源路径严禁设置 CORS 属性，防止浏览器缓存槽分裂导致封面双倍下载。
2. **后台与交互 Canvas 帧率 / DPR / 休眠铁律**：
   - `ApertureBackdrop` 全屏柔焦背景 Canvas 封顶 `dpr <= 1`、桌面帧率封顶 `<= 30fps`，移动端绘制首帧静态光影与浮尘后自动停止连续 `rAF` 重绘并跳过亚麻织纹像素循环，避免底层刷新触发上层 `backdrop-blur` 高斯模糊重算；全屏弹层（灯箱 / 熄灯听画 / 黑胶 B 面 / 关于 / 硬币）打开或 `document.hidden` 时立即停帧；
   - `RhythmLightStage` 封顶 `dpr <= 1.5`（移动 `<= 1`）、桌面 `<= 60fps` / 移动 `<= 30fps`，宽幅光海与光环使用预烘焙离屏 Sprite，禁止每帧创建大量渐变与全画布 `fillRect`；
   - `RakingLightCanvas`（灯箱掠射侧光）、`CinemaPointerPlayground`、`CraftVinylDisc` 在指针静止收敛、空闲或 `document.hidden` 时必须自动停止 `rAF` 休眠，零后台空转；移动端不挂载桌面指针彩蛋画布、不烘焙 hover 专属纹理、不预热或加载 WebGL 转场分包，并禁用固定浮层的移动实时 `backdrop-blur-xl`；
   - `PlayerContext` 在移动端跳过 `AudioContext.createMediaElementSource` 接管与同源 `crossOrigin`，直走系统原生硬件流媒体管线（律动自动走时间轴包络降级）；
   - 交互高频反馈（如 `ApertureDialRail` 刻度波峰）必须使用纯 GPU `transform: scaleY` + `rAF` / ref，严禁在 `pointermove` 内触发 React 全组件重渲染或 CSS `height` 布局回流；封面切换严禁动画化非合成 `filter`。
3. **字体静态双层子集与有界内存**：`font-optimize.mjs` 剥离源码注释字符，使用 `fontTools.varLib.instancer` 将可变字体固化为静态单字重轮廓并拆分为「首屏核心字集 `editorial`（仅 preload 此包）」与「正文扩展字集 `editorialExtra`（按 `unicode-range` 懒加载，不 preload）」，同时写入完整全站 `charsHash` 与 `stale` 状态；模块级缓存 `Map` 统一设有界容量上限（离屏烘焙优先 `toBlob` + `URL.createObjectURL` 并在 LRU 淘汰时 `revokeObjectURL`）。

### 5.3 发布前自动架构门禁（`deploy-preflight.mjs`）

`deploy.mjs` 在构建后、上传 Cloudflare Pages 前强制执行 `runDeployPreflight()`（也可随时单独运行 `node SourceCode/pipeline/lib/deploy-preflight.mjs`），任一不通过即阻断发版：

1. 校验 `cfProject` 有效且绝不为保留主站 `being-site`；
2. 校验无根目录 `dist/404.html`、存在 `dist/{assets,fonts,media}/404.html` 且不存在外泄的 `dist/fonts/manifest.json`；
3. 解析校验 `dist/_headers` 顶层 `/*`、`/data/*`、`/rss.xml`、子目录 `404.html` 的 `no-store`、`/media/*.mp4` 的 `! Content-Type` + `Content-Type: audio/mp4` 与全部 `! Cache-Control` 单空格防拼接语法；
4. 校验 `dist/index.html` 零外部字体 CDN、无废弃 `IBM Plex Mono` 声明、不预加载正文扩展字体包，且 preload 与入口 JS 中的 `catalog.json?v=` 与实际文件 SHA-256 完全一致；
5. 校验 `catalog.json` 全部媒体带 8 位内容哈希且与 `dist/` 物理文件逐一匹配、移动端封面 `cover-sm.webp <= 110 KB`、桌面封面 `cover.webp <= 260 KB`；
6. 校验 Web 音频容器与码率红线（禁用不命中 Cloudflare 默认边缘缓存的 `.m4a` 后缀；朗读平均码率 `<= 96 kbps`、原声曲平均码率 `<= 144 kbps`），杜绝因缺 `ffmpeg` 静默回退导致高码率或不可缓存音频上线；
7. 校验自托管中文字体 `charsHash` 与全站实时字符集一致、`stale !== true`，核心包与扩展包物理文件齐全且满足体积红线（核心包 `<= 120 KB`，中文字体总计 `<= 320 KB`）；
8. 校验 `dist/` 全部文件均低于 Cloudflare Pages `25 MiB` 单文件上限。

<!-- BEGIN_BWF_DESIGN_STATE -->

```yaml
version: 1.0.8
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
```

<!-- END_BWF_DESIGN_STATE -->
