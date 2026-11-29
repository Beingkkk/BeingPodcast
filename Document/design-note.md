# BeingPodcast 轻量设计锁定（SL）

## 1. 目标

将 BeingPodcast（Being 声场）官网与内容管线从初版原型，升级为**「纯白斜光 · 黑白暗房」通透一页式声音播客空间**：降低作者输入门槛（文章免手动分场与分段），新增随音频实时起伏的 3D「声场粒子光幕」动效，切集不打断/不自动播放，并基于主站 `being.net.ai` 现行 LOGO 完成银白纯白暗房同源融合设计。

---

## 2. Must Have（核心必选需求，共 5 项）

### MH-1 字体排印体系与无灯罩自由丁达尔光柱（含穿光浮尘与拉绳盲听）

- **色彩系统**：极暗墨黑底色（开灯主画布 `#07080B`、盲听暗房 `#040507`、左侧边栏 `#0A0B0F`），辅以纯白高对比主控（`#F5F6F8`）、银白阅读正文（`#C4C9D4` / `#C9CDD6`）与细银分割线（`rgba(255, 255, 255, 0.08)`），彻底告别土金/暖黄配色，把唯一色彩留给单集封面。
- **三层字体排印体系（字体 2）**：通过按需分片 WebFont 接入 `Plus Jakarta Sans` + `Noto Sans SC`（轻字重无衬线 UI 与标题）、`LXGW WenKai Screen`（霞鹜文楷屏幕版，专为 `17px / 2.08` 连续文稿与简介打造）与 `IBM Plex Mono`（精密等宽数字元数据），彻底摆脱 Windows 默认微软雅黑的暗底白字膨胀感。
- **无灯罩自由丁达尔光柱 + 穿光显影浮尘 + 物理拉绳（`InteractiveSpotlight.tsx`）**：
  - 彻底移除实体灯具图标与开关按钮，全舞台透明 Canvas 由左上角画外隐形光源投射多层柔焦丁达尔空气光柱与 3 缕呼吸光丝；
  - 54 颗暗房空气微尘缓慢飘浮，仅当飘入或被光柱扫过时闪烁显影，出光隐没；
  - **三态无冲突控光**（严格放行交互控件与划词复制）：默认温柔李萨如巡游 → 鼠标移动慢阻尼跟手 / 空白处拖曳快速牵光 → 点击非交互空白处即泛微光涟漪并稳稳定格（再点或拖曳解冻）；
  - 保留右上角物理弹簧拉绳与轻脆 `~18ms` 机械「咔哒」声切换「开灯 / 熄灯盲听」两态；熄灯态下非焦点内容柔和淡暗（悬停复明），仅留 3D 粒子星尘与当前句微光浮现。
- **图标与无障碍规范**：统一使用 `@phosphor-icons/react` 图标库，界面零 emoji，支持 `prefers-reduced-motion`。

### MH-2 左侧通栏铭牌、无顶栏通透空间与「关于」精简

- **桌面端无顶栏通透双栏（`>= 1024px`）**：取消传统顶部横贯导航条，桌面端左右直达满屏：
  - **左栏（`324px–356px`）**：顶部设**独立放大电台铭牌区（LOGO 图标 `48px`，`Being 声场` `21px` + `BEING SOUNDFIELD`）**，中段为极简下划线专栏筛选（「全部 / 人机之间 / 技术之思」）与通透滚动节目单，底部轻量驻留 `ON AIR / STANDBY`、「关于」与 `RSS`。
  - **右栏（无框通透暗房主空间）**：去掉厚重圆角边框盒嵌套，封面、放大单集主标题（`24px–28px`）、透明 3D 声场粒子光幕、悬浮精炼播放控件与通透霞鹜文楷文稿直接呼吸在丁达尔白光下；移除冗余底部 `MiniPlayer`。
- **切换单集不自动播放**：点击左侧或抽屉节目条目时调用 `selectEpisode()` 暂停原声并加载目标单集元数据与归零进度、同步 URL（`/episode/:slug`），绝不自动播放，需由用户主动点击播放键、按空格键或点文稿句子才开始播放。
- **手机竖屏（`< 1024px`）**：顶部保留超轻量透明浮栏（「节目单」抽屉触发器 + 放大精简 LOGO + `关于/RSS`），点击滑出左侧抽屉（`EpisodeDrawer`，支持 `Esc` / 遮罩 / 选集收起）；向下直入自由丁达尔光主播放台与连续文稿。
- **「关于」精简弹层**：去掉专栏跳转卡片，仅保留个人定位与制作简介 + 底部主站与 RSS 按钮（同时兼容 `/about` 路由）。

### MH-3 无感分场的内容管线与连续文稿流

- **输入免分场**：作者只需提供飞书文章链接或文章原文即可。扩展 `SourceCode/pipeline/prepare-script.mjs`，支持直接输入纯文本或普通 Markdown，不再要求作者手写 `## S01` 章节标题或 `---` 分场分隔符。
- **内部透明切块与听觉化处理**：管线自动执行听觉化清理（剔除或提示改写代码围栏、Markdown 表格、图片语法与裸 URL），并在内部按句末安全字数上限（约 `500` 字）透明切分为内部场次，以适配 `being-tts` 显存与单场合成稳定性。
- **全站 Slogan 母版与 BGM 交叉循环混音**：通过 `SourceCode/pipeline/build-slogans.mjs` 一次性合成并复用 `SourceCode/config/audio/intro.wav`、`outro.wav` 全站片头/片尾母版（文章文字稿正文保持纯粹不写入 Slogan）；`mix-episode.mjs` 自动拼入首尾母版并同步偏移句词时间轴，同时将 BGM 铺底从硬循环升级为 `acrossfade` 平滑交叉淡化无缝循环再进行侧链闪避混音（BGM 按文章情绪通过 `gemini-aigc` 生成，严格遵守付费前先确认参数与预估费用的项目红线）。
- **配套音乐双声道播放与单一导语契约**：
  - 管线侧（`mix-episode.mjs` 与 `sync-site.mjs`）支持将单集配套音乐（`assets/theme-song.*` + `theme-song.json`）转码打包为 `dist/theme-song.mp3`，并在有元数据但暂无本地 MP3 时透出 `audioUrl: ""` 的 `themeSong` 信息；文字总结保持 `episode.json` 单一精炼导语 `summary`。
  - 前端主控条紧邻播放控制组内置双态切换钮（方案 1A）：口播态显示 `同情绪音乐`（宽屏附带歌名），切入音乐态后翻转为 `[ 朗读 | 音乐 ]` 分段胶囊，隐藏倍速选择器并替换为单曲循环按钮，且对「朗读 / 音乐」双轨按单集独立记忆播放进度；切至其他单集仍默认回到朗读态、归零且不自动播放。
  - 下方舞台支持 `歌词 / 原文` 轻量切换（默认展示霞鹜文楷排版歌词与 `IBM Plex Mono` 弱化段标；查看原文时关闭口播自动跟随，点击任意句子立即切回朗读并从该句起播）；若某集暂无本地可播放音频，不展示 Suno 外链回退，直接以原生暗房文案提示「这个节目暂没有音乐表达」。
- **前端连续自然流文稿**：移除强制的「本集章节」卡片、进度条章节刻度标记与分场大标题栏，以连续自然阅读流渲染文稿，完整保留逐句/逐词高亮、点击任意句子跳播、关键词检索与自动跟随回正功能。同步更新 `generate-demo.mjs` 示例数据为连续流结构。

### MH-4 3D「声场粒子光幕」与光影联动动效

- **Web Audio 分析链**：`PlayerContext` 惰性创建 Web Audio `AudioContext`、`MediaElementAudioSourceNode` 与 `AnalyserNode`（`<audio crossOrigin="anonymous">`），向播放器组件暴露只读 `analyserRef`。
- **3D 粒子光幕 Canvas 组件**：新增完全透明无框的高 DPI `<canvas>` 组件 `AcousticParticleField.tsx` 悬浮嵌入播放控制台。
  - **播放态与光向联动**：构建 36×6（216 颗）带 3D 透视景深的纯白/银白微光粒子波面与细腻横向声场连丝，受频谱与时域能量实时驱动产生起伏呼吸，并通过 `beamFocusRef` 实时随丁达尔光束落点动态偏移粒子受光高光重心；切至同情绪音乐态时保持黑白暗房配色并以略舒展的旋律波幅律动响应，同时左栏状态指示切换为 `ON AIR · MUSIC`。
  - **熄灯盲听与待机态**：熄灯后粒子星尘在极致暗夜中以居中柔和星光独自起伏；暂停后平滑阻尼收敛为平静水平星尘波面并停止高频动画循环以降低功耗。
  - **容错与无障碍**：内置跨域或自动播放策略导致的静默采样检测，自动平滑过渡为有机载波律动；响应 `prefers-reduced-motion` 显示静态立体星尘。

### MH-5 主站同源的「Being 声场」银白融合 LOGO

- **同源与配色锁定**：沿用 `E:\Developer\BeingAuto\SourceCode\brand` 主站星轨猫星球与 `B` 字母原稿，采用**方向 B（底部电磁波脉冲基线）**并全面去金化，输出纯白主体 `#F5F6F8` + 银白星轨 `#C4CBD8` + 冰白微光底部脉冲基线的统一矢量 `BrandLogo.tsx` 与 `favicon.svg`。

---

## 3. 验收场景（VS-1 至 VS-7，覆盖全部分条 Must Have）

1. **VS-1 字体排印、自由丁达尔光柱与拉绳盲听（对应 MH-1）**：正文呈现霞鹜文楷温润呼吸感，UI 与标题呈现现代轻黑体与 `IBM Plex Mono` 等宽层次；无实体灯具，丁达尔光柱支持默认巡游、鼠标随行/拖曳牵引与点击空白处微光涟漪定格（不拦截控件或划词），伴随 54 颗微尘穿光显影；右上弹簧拉绳可轻脆切换盲听两态。
2. **VS-2 桌面无顶栏通透空间与静默切集（对应 MH-2）**：桌面视口（`>= 1024px`）取消传统横贯顶栏，左栏顶部呈现放大电台铭牌（`48px` LOGO + `Being 声场`），右侧主标题与播放区无框通透呼吸；点击左侧任意单集时右侧视图与 URL 同步切换且**不自动播放**。
3. **VS-3 手机竖屏抽屉（对应 MH-2）**：手机竖屏（`< 1024px`，例如 `390×844`）顶部仅留轻量透明浮栏，首屏直出播放台与文稿；点击「节目单」滑出抽屉列表；按 `Esc`、点击遮罩或选集均可关闭抽屉且切换后不自动播放。
4. **VS-4 无分场内容导入与连续文稿（对应 MH-3）**：向 `prepare-script.mjs` 提供不包含 `## S01` 标题与 `---` 分隔符的纯文章内容时，脚本自动完成透明分块并通过 `--check` 校验与 `pipeline.test.mjs` 单测；前端以无框通透连续流渲染文稿，点击任意句子可精准跳播且高亮跟随正常。
5. **VS-5 3D 声场粒子光幕与光影联动（对应 MH-4）**：点击播放示例音频时，`AcousticParticleField` 无框透明粒子波面随声音节奏立体起伏呼吸，跟随丁达尔光柱焦点自然偏移高光；熄灯盲听态下星尘独自在暗夜中发光闪烁；暂停后平滑收敛并停止空转；开启 `prefers-reduced-motion` 时展示静态立体星尘波面。
6. **VS-6 银白融合 LOGO 一致性（对应 MH-5）**：左栏放大铭牌与浏览器标签页 `favicon.svg` 在纯白暗房下清晰锐利，保留主站星轨猫星球 / `B` 字母造型与底部电磁波脉冲基线，与整体纯白斜光视觉高度统一。
7. **VS-7 同情绪配套音乐双声道交互（对应 MH-3、MH-4）**：点击主控条内「同情绪音乐」可平滑切换为 `[ 朗读 | 音乐 ]` 分段胶囊、隐藏倍速并显示单曲循环按钮，下方舞台默认以霞鹜文楷呈现带极细段标的歌词并支持 `歌词 / 原文` 切换；双轨独立记忆播放进度且在音乐原文中点击句子可自动切回朗读跳播；无本地音频时直接以原生暗房提示「这个节目暂没有音乐表达」，不展示 Suno 外链回退。

---

## 4. 任务拆分（批准进入 S4 后按序执行）

- **T1 视觉 Token、深夜台灯光束与融合 LOGO**：重写 `SourceCode/web/src/index.css`、`SourceCode/web/index.html`、新建 `BrandLogo.tsx`（含 `favicon.svg`）与 `AboutModal.tsx`，重构 `Header.tsx`（含移动端「节目单」触发入口）。
- **T2 一页式工作台与移动端抽屉**：重构 `SourceCode/web/src/App.tsx`，新增 `RadioWorkspacePage.tsx`、`EpisodeListPanel.tsx`、`EpisodeDrawer.tsx`，退役原双页独立布局与 `MiniPlayer.tsx`（兼容保留 `/column/:columnId`、`/episode/:slug`、`/about` 路由）。
- **T3 Web Audio 分析链与电磁波音轨**：更新 `SourceCode/web/src/context/PlayerContext.tsx` 接入 `AnalyserNode` 并暴露 `analyserRef`，新建 `ElectromagneticWave.tsx`，重构 `SourceCode/web/src/components/AudioControls.tsx`。
- **T4 连续文稿流与无感分场管线**：更新 `TranscriptView.tsx` 去掉章节大标题栏并优化深夜阅读对比度；扩展 `SourceCode/pipeline/prepare-script.mjs` 与 `lib/script-parser.mjs` 支持免分场文章自动透明切块；更新 `generate-demo.mjs` 与 `SourceCode/pipeline/test/pipeline.test.mjs`，同步刷新 `Document/architecture.md` 与 `Document/episode-workflow.md`。
- **T5 全量验证**：依次执行管线单测（`node --test SourceCode/pipeline/test/pipeline.test.mjs`）、重新生成演示数据并同步站点（`generate-demo.mjs` + `sync-site.mjs`）、TypeScript 类型检查与生产构建（`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`），并在本地启动预览验证桌面端与手机竖屏交互及电磁波表现。

---

## 5. 关键假设

1. **「文章不需要分段落」的语义边界**：假定核心诉求是「作者无需手动按播客格式拆分 `## S01` 章节或维护段落分场标签，直接给整篇文章内容即可」；前端文稿以连续顺滑自然流展示，保留自然段行间微距以保障长文可读性，去掉强制的章节标题分割与章节卡片。若 Being 希望连自然空行也全部合并为单一紧凑文本块，可在 SL 审批时说明。
2. **BGM 与付费红线**：管线层面的「按内容生成合适 BGM」仍严格遵循项目红线，任何调用 `gemini-music.mjs` / `gemini-image.mjs` 前必须先向 Being 报告参数与预估费用并获明确确认，绝不自动扣费。
3. **主站 LOGO 原稿前置条件**：S4 落地 `BrandLogo.tsx` 与 `favicon.svg` 前，必须以 Being 提供的主站原图/SVG 或 `personal-site` 路径为唯一依据。

---

## 6. 风险与缓解

| 风险 | 影响 | 缓解方案 |
|---|---|---|
| 跨域资源或浏览器策略导致 Web Audio `AnalyserNode` 输出全零 | 电磁波不动或音频被静音 | `<audio>` 显式配置 `crossOrigin="anonymous"`，内置帧能量静默检测，连续静默时平滑切换为拟真频率调制波，保证声音与动效均不中断。 |
| 整篇长文直接送入 `being-tts` 易触发单次推理过长或显存峰值 | TTS 合成失败或对齐漂移 | `prepare-script.mjs` 在内部按句末标点自动透明切分为 `<= 500` 字的内部块供 `clone.py` 合成，前端渲染时忽略内部块边界，保持完整连续流。 |
| 深夜暗色叠加光锥导致文字对比度下降或 Canvas 掉帧 | 阅读疲劳或移动设备发热 | 光锥独立固定于背景浅透明度层；正文高对比暖白渲染；Canvas 监听暂停收敛完毕后自动停止 `requestAnimationFrame` 空转。 |
| 主站 `being.net.ai` LOGO 原稿暂缺 | 无法确保 `BrandLogo` 与主站像素/几何级一致 | 列为 SL 阶段 `[V] fatal-unknown` 显式阻塞检查项，拿到原稿并确认方向后再执行 S4 编码。 |

---

## 7. Spike 结论

现有基线已完成 React 19 + Tailwind v4、音频播放与逐词时间轴对齐、FFmpeg `sidechaincompress` 混音及 `being-tts` 衔接验证；Web Audio `AnalyserNode` 与 Canvas 2D 均属浏览器原生标准接口，无未知技术障碍，本阶段无需编写一次性 spike 代码。

<!-- BEGIN_BWF_DESIGN_STATE -->

```yaml
version: 1.0.5
changelog:
  - date: "2026-11-27"
    proposal: "0001"
    type: Type-B
    summary: 归档合并 proposal-0001
  - date: "2026-11-27"
    proposal: "0002"
    type: Type-B
    summary: 归档合并 proposal-0002
  - date: "2026-11-27"
    proposal: "0003"
    type: Type-B
    summary: 归档合并 proposal-0003
  - date: "2026-11-28"
    proposal: "0004"
    type: Type-B
    summary: 归档合并 proposal-0004
  - date: "2026-11-29"
    proposal: "0005"
    type: Type-B
    summary: 归档合并 proposal-0005
```

<!-- END_BWF_DESIGN_STATE -->
