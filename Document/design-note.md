# BeingPodcast 轻量设计锁定（SL）

## 1. 目标

将 BeingPodcast（Being 声场）官网与内容管线从初版原型，升级为**「深夜书房 · 柔光声场」通透一页式声音播客空间**：降低作者输入门槛（文章免手动分场与分段），新增随音频实时起伏的 3D「声场粒子光幕」动效，并构建具备深夜书房炭墨纵深、哑光黑纸微粒、随每期封面联动的环境漫射光晕、右侧声学几何微结构与声场微呼吸的空间舞台；切集不打断/不自动播放，并基于主站 `being.net.ai` 现行 LOGO 完成银白纯白暗房同源融合设计。

---

## 2. Must Have（核心必选需求，共 5 项）

### MH-1 字体排印体系、深夜书房空间背景与自由丁达尔光柱（含穿光浮尘与拉绳盲听）

- **深夜书房炭墨色彩与哑光黑纸微粒**：告别冷死黑平涂，开灯主画布抬升至带极微暖意的深夜书房炭灰 `#111010` 配合径向空间纵深暗角（`#1B1917` → `#090809`），左侧边栏 `#141313`，主控与正文做极克制暖白纸感校准（`#F5F3EF` / `#CCCAC6`）与细微暖边线（`rgba(255, 250, 242, 0.075)`），全屏叠加 `opacity: 0.032` 的静态 SVG 胶片颗粒纹理（`.study-grain`）；熄灯盲听暗房保留极致深黑 `#050506`，显著拉开「开灯书房 vs 熄灯暗房」的仪式反差，彻底告别土金/暖黄配色。
- **三层字体排印体系（字体 2）**：通过按需分片 WebFont 接入 `Plus Jakarta Sans` + `Noto Sans SC`（轻字重无衬线 UI 与标题）、`LXGW WenKai Screen`（霞鹜文楷屏幕版，专为 `17px / 2.08` 连续文稿与简介打造）与 `IBM Plex Mono`（精密等宽数字元数据），彻底摆脱 Windows 默认微软雅黑的暗底白字膨胀感。
- **封面环境光晕、声学几何微结构与无灯罩自由丁达尔光柱（`coverPalette.ts` + `InteractiveSpotlight.tsx`）**：
  - **随每期封面联动的极淡环境色光晕**：通过 `24×24` 离屏 Canvas 采样单集封面并执行深夜书房 HSL 安全钳制（饱和度 `12%--34%`、明度 `44%--62%`；无封面或灰度图回落中性暖石板光色），在单一舞台 Canvas 中渲染主/次两团 `screen` 柔焦漫射光晕，切集约 `1.2s` 平滑变色，熄灯自动淡出。
  - **极淡声学几何微结构**：以舞台右侧偏上（`x ≈ 0.74 * width, y ≈ 0.25 * height`）为隐形圆心绘制 `6` 道极细同心声学弧线（最高透明度 `0.045--0.065`）与 `3` 条稀疏微刻度径向线，对左侧文稿阅读区施加软渐变遮罩防压字，并在丁达尔光束落点掠过时呈现局部受光微雕呼应。
  - **声场驱动微呼吸与自由丁达尔斜光**：复用 Web Audio `AnalyserNode` 能量并施加强阻尼平滑，让封面光晕（`0%--7%`）、声学弧线（`0--5px`）与略调微暖的丁达尔斜光随声音产生极轻微呼吸；保留 54 颗穿光显影浮尘与三态无冲突控光（巡游 → 鼠标跟手/拖曳 → 点击空白处微光涟漪定格），并支持右上角物理弹簧拉绳与 `~18ms` 机械「咔哒」声切换「开灯书房 / 熄灯盲听」。
- **图标与无障碍规范**：统一使用 `@phosphor-icons/react` 图标库，界面零 emoji，支持 `prefers-reduced-motion`。

### MH-2 左侧通栏铭牌、无顶栏通透空间与「关于」精简

- **桌面端无顶栏通透双栏（`>= 1024px`）**：取消传统顶部横贯导航条，桌面端左右直达满屏：
  - **左栏（`324px–356px`）**：顶部设**独立放大电台铭牌区（LOGO 图标 `48px`，`Being 声场` `21px` + `BEING SOUNDFIELD`）**，中段默认呈现单一通透滚动节目单（`PROGRAMS` 与 `{N} EP` 集数统计，不区分专栏；当 `columns.json` 配置 2 个及以上专栏时自动恢复极简下划线专栏筛选），底部轻量驻留 `ON AIR / STANDBY` 和「关于」。
  - **右栏（无框通透暗房主空间）**：去掉厚重圆角边框盒嵌套，封面、放大单集主标题（`24px–28px`）、透明 3D 声场粒子光幕、悬浮精炼播放控件与通透霞鹜文楷文稿直接呼吸在丁达尔白光下；移除冗余底部 `MiniPlayer`。
- **切换单集不自动播放**：点击左侧或抽屉节目条目时调用 `selectEpisode()` 暂停原声并加载目标单集元数据与归零进度、同步 URL（`/episode/:slug`），绝不自动播放，需由用户主动点击播放键、按空格键或点文稿句子才开始播放。
- **手机竖屏（`< 1024px`）**：顶部固定「节目单」、品牌和「关于」，极窄屏保留品牌中文名；节目单抽屉支持 `Esc`、遮罩和选集收起。封面与可换行的标题并排；播放操作在朗读与音乐状态下均保持单行紧凑布局，极窄屏播放键仅显示图标，文稿工具可按可用宽度换行。
- **随滚动拉灯**：弹簧拉绳固定于视口右侧，桌面在主舞台右上，手机在顶部导航下方。主舞台留出拉绳操作区，滚动文稿时支持随时点击、拖拽或用键盘切换开关灯。
- **「关于」精简弹层**：展示个人定位、制作简介、个人主站链接、主站公开邮箱及公众号二维码；内容过高时在弹层内部滚动，兼容 `/about` 路由。订阅入口从导航和弹层移除，内容管线继续生成现有 RSS 文件。

### MH-3 无感分场的内容管线与连续文稿流

- **输入免分场**：作者只需提供飞书文章链接或文章原文即可。扩展 `SourceCode/pipeline/prepare-script.mjs`，支持直接输入纯文本或普通 Markdown，不再要求作者手写 `## S01` 章节标题或 `---` 分场分隔符。
- **内部透明切块与听觉化处理**：管线自动执行听觉化清理（剔除或提示改写代码围栏、Markdown 表格、图片语法与裸 URL），并在内部按句末安全字数上限（约 `500` 字）透明切分为内部场次，以适配 `being-tts` 显存与单场合成稳定性。
- **全站 Slogan 母版与 BGM 交叉循环混音**：通过 `SourceCode/pipeline/build-slogans.mjs` 一次性合成并复用 `SourceCode/config/audio/intro.wav`、`outro.wav` 全站片头/片尾母版（文章文字稿正文保持纯粹不写入 Slogan）；`mix-episode.mjs` 自动拼入首尾母版并同步偏移句词时间轴，同时将 BGM 铺底从硬循环升级为 `acrossfade` 平滑交叉淡化无缝循环再进行侧链闪避混音（BGM 按文章情绪通过 `gemini-aigc` 生成，严格遵守付费前先确认参数与预估费用的项目红线）。
- **配套音乐双声道播放与单一导语契约**：
  - 管线侧（`mix-episode.mjs` 与 `sync-site.mjs`）支持将单集配套音乐（`assets/theme-song.*` + `theme-song.json`）转码打包为 `dist/theme-song.mp3`，并在有元数据但暂无本地 MP3 时透出 `audioUrl: ""` 的 `themeSong` 信息；文字总结保持 `episode.json` 单一精炼导语 `summary`。
  - 前端主控条紧邻播放控制组内置双态切换钮（方案 1A）：口播态在桌面显示 `同情绪音乐` 并附带歌名，小屏改为 `音乐` 或纯图标，切入音乐态后翻转为 `[ 朗读 | 音乐 ]` 分段胶囊，隐藏倍速选择器并替换为单曲循环按钮，且对「朗读 / 音乐」双轨按单集独立记忆播放进度；切至其他单集仍默认回到朗读态、归零且不自动播放。
  - 下方舞台支持 `歌词 / 原文` 轻量切换。歌词默认使用霞鹜文楷排版与 `IBM Plex Mono` 段标。有时间轴的曲目逐行高亮、自动滚动，手动滚动暂停跟随，可通过「回到当前歌词」恢复。查看原文时关闭口播自动跟随，点击任意句子立即切回朗读并从该句起播。暂无可播放音频时显示「这个节目暂没有音乐表达」。
- **前端连续自然流文稿**：移除强制的「本集章节」卡片、进度条章节刻度标记与分场大标题栏，以连续自然阅读流渲染文稿，完整保留逐句/逐词高亮、点击任意句子跳播、关键词检索与自动跟随回正功能。所有可见段落统一使用 `2em` 首行缩进，延续段仅缩小段前距。同步更新 `generate-demo.mjs` 示例数据为连续流结构。

### MH-4 3D「声场粒子光幕」与光影联动动效

- **Web Audio 分析链**：`PlayerContext` 惰性创建 Web Audio `AudioContext`、`MediaElementAudioSourceNode` 与 `AnalyserNode`（`<audio crossOrigin="anonymous">`），向播放器组件暴露只读 `analyserRef`。
- **3D 粒子光幕 Canvas 组件**：新增完全透明无框的高 DPI `<canvas>` 组件 `AcousticParticleField.tsx` 悬浮嵌入播放控制台。
  - **播放态与光向联动**：构建 36×6（216 颗）带 3D 透视景深的纯白/银白微光粒子波面与细腻横向声场连丝，受频谱与时域能量实时驱动产生起伏呼吸，并通过 `beamFocusRef` 实时随丁达尔光束落点动态偏移粒子受光高光重心；切至同情绪音乐态时保持黑白暗房配色并以略舒展的旋律波幅律动响应，同时左栏状态指示切换为 `ON AIR · MUSIC`。
  - **熄灯盲听与待机态**：熄灯后粒子星尘在极致暗夜中以居中柔和星光独自起伏；暂停后平滑阻尼收敛为平静水平星尘波面并停止高频动画循环以降低功耗。
  - **容错与无障碍**：内置跨域或自动播放策略导致的静默采样检测，自动平滑过渡为有机载波律动；响应 `prefers-reduced-motion` 显示静态立体星尘。

### MH-5 主站同源的「Being 声场」银白融合 LOGO

- **同源与配色锁定**：沿用 `E:\Developer\BeingAuto\SourceCode\brand` 主站星轨猫星球与 `B` 字母原稿，采用**方向 B（底部电磁波脉冲基线）**并全面去金化，输出纯白主体 `#F5F6F8` + 银白星轨 `#C4CBD8` + 冰白微光底部脉冲基线的统一矢量 `BrandLogo.tsx`。`favicon.svg` 不再使用字母 B，仅保留深色圆角底与居中银白电波，并通过版本参数避免旧缓存。

---

## 3. 验收场景（VS-1 至 VS-7，覆盖全部分条 Must Have）

1. **VS-1 字体排印、深夜书房空间背景、自由丁达尔光柱与拉绳盲听（对应 MH-1）**：开灯呈现带径向纵深与哑光颗粒的深夜书房炭墨质感，主舞台右侧漫射与当集封面联动的极淡环境光晕，同心声学几何微结构只在留白区隐现且绝不压字，播放时随声场极轻微呼吸；正文呈现霞鹜文楷温润呼吸感，UI 与标题呈现现代轻黑体与 `IBM Plex Mono` 等宽层次；无实体灯具，丁达尔光柱支持默认巡游、鼠标随行/拖曳牵引与点击空白处微光涟漪定格（不拦截控件或划词），伴随 54 颗微尘穿光显影；右上弹簧拉绳可轻脆切换开灯书房与 `#050506` 熄灯盲听两态。
2. **VS-2 桌面无顶栏通透空间与静默切集（对应 MH-2）**：桌面视口（`>= 1024px`）取消传统横贯顶栏，左栏顶部呈现放大电台铭牌（`48px` LOGO + `Being 声场`），右侧主标题与播放区无框通透呼吸；点击左侧任意单集时右侧视图与 URL 同步切换且**不自动播放**。
3. **VS-3 手机布局与关于（对应 MH-2）**：在 `320×844` 与 `390×844` 等窄屏查看播放台和文稿时，朗读与音乐状态的主要播放操作均保持单行，无横向溢出、控件遮挡，滚动后可以操作拉绳；点击「节目单」滑出抽屉列表，按 `Esc`、点击遮罩或选集均可关闭且切换后不自动播放。「关于」展示个人主站、邮箱与二维码，桌面和手机均无订阅入口。
4. **VS-4 无分场内容导入与连续文稿（对应 MH-3）**：向 `prepare-script.mjs` 提供不包含 `## S01` 标题与 `---` 分隔符的纯文章内容时，脚本自动完成透明分块并通过 `--check` 校验与 `pipeline.test.mjs` 单测；前端以无框通透连续流渲染文稿，点击任意句子可精准跳播且高亮跟随正常。
5. **VS-5 3D 声场粒子光幕与光影联动（对应 MH-4）**：点击播放示例音频时，`AcousticParticleField` 无框透明粒子波面随声音节奏立体起伏呼吸，跟随丁达尔光柱焦点自然偏移高光；熄灯盲听态下星尘独自在暗夜中发光闪烁；暂停后平滑收敛并停止空转；开启 `prefers-reduced-motion` 时展示静态立体星尘波面。
6. **VS-6 银白融合 LOGO 一致性（对应 MH-5）**：左栏放大铭牌保留主站星轨猫星球与底部电磁波脉冲基线；浏览器标签页 `favicon.svg` 使用无字母 B 的居中银白电波，在小尺寸下仍清晰可辨，与整体纯白斜光视觉高度统一。
7. **VS-7 同情绪配套音乐双声道交互（对应 MH-3、MH-4）**：点击主控条内「同情绪音乐」可平滑切换为 `[ 朗读 | 音乐 ]` 分段胶囊、隐藏倍速并显示单曲循环按钮，下方舞台默认以霞鹜文楷呈现带极细段标的歌词并支持 `歌词 / 原文` 切换。检查有时间轴时的高亮和滚动跟随、手动滚动后的回正，以及拖动进度和循环回到片头时的定位。双轨独立记忆播放进度，在音乐原文中点击句子可自动切回朗读跳播。无时间轴时显示静态歌词，无本地音频时显示「这个节目暂没有音乐表达」。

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
version: 1.0.11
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
  - date: "2026-11-29"
    proposal: "0006"
    type: Type-B
    summary: 归档合并 proposal-0006
  - date: "2026-12-01"
    proposal: "0008"
    type: Type-B
    summary: 归档合并 proposal-0008
  - date: "2026-12-01"
    proposal: "0009"
    type: Type-B
    summary: 归档合并 proposal-0009
  - date: "2026-12-01"
    proposal: "0010"
    type: Type-B
    summary: 归档合并 proposal-0010
  - date: "2026-12-01"
    proposal: "0011"
    type: Type-B
    summary: 归档合并 proposal-0011
  - date: "2026-12-06"
    proposal: "0012"
    type: Type-B
    summary: 归档合并 proposal-0012
```

<!-- END_BWF_DESIGN_STATE -->
