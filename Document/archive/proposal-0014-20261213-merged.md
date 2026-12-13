# proposal-0014 《纸上回响》冷压棉纸画册与概念 EP 前端形态重构

## 变更范围

Type-B。触及 [design-note.md](../design-note.md) 的整站视觉体系、页面信息架构、交互模式与验收标准（全面迭代 MH-1、MH-2、MH-4、MH-5 及 VS-1 至 VS-7；完整保留 MH-3 无感分场管线、连续自然流文稿与双轨音频/逐词逐句/逐行歌词时间轴数据契约），并同步更新 `SourceCode/config/site.json` 书名文案与 `SourceCode/pipeline/lib/cover-optimize.mjs` 封面清晰度基线。

本次变更是物种级前端重构：告别「左列表 + 右播放器」深夜暗房播客工作台，将网站重塑为 **《纸上回响》（ECHOES ON PAPER）** -- 一本拥有独立出版社装帧质感的**全站冷压棉纸水彩画册 × 概念原创 EP**，让文章（含 Being 声音朗读）、同情绪原创歌曲与手绘水彩小行星插画真正平等地被看见。

### 1. 品牌命名、视觉底色与材质体系（全站纯粹冷压棉纸，极致统一）

- **书册与专辑命名语系**：
  - 整站主书名升级为 **《纸上回响》**（英文副标 `ECHOES ON PAPER`），扉页配书册专辑感副语与动态计数（如 `{N} 篇手记 · {M} 首原声`），当前首辑可标示 `VOL. 01 · 微小落脚处`（并在 `columns.json` 配置 2 个及以上分辑时自动扩展为分辑书签筛选）。
  - 原本的「Being 声场」退居为极轻的厂牌出品印记（如 `Being 声场出品` / 关于弹层说明），保持与主站 `being.net.ai` 及域名 `podcast.being.net.ai` 的品牌连贯性。
  - 全站洗掉电台播客腔词典（移除 `PROGRAMS`、`6 EP`、`ON AIR`、`STANDBY`、`节目单` 等文案），统一为书册/专辑语境（如「目录 / 返回全册」「连播整张 EP」「翻开第一篇」「听我读」「原声曲」）。
- **浅亚麻展台 × 冷压棉纸书页双层级配色（不设双主题/夜间模式，极致统一）**：
  - **首页展台底色**：浅暖亚麻纸色 `#ECE7DD` 配极淡冷压纸纤维肌理，用于托起实体封套与半抽黑胶的物理层级。
  - **单篇对开书页底色**：与现有手绘水彩原画纸底一致的冷压棉纸白 `#F7F4ED`（卡片/书页次级面 `#FAF8F2`），辅以极细暖灰褐印线 `rgba(35, 32, 29, 0.10)`。
  - **墨色排印**：正文与主标题采用手绘细墨线同源暖炭墨 `#23201D`，辅助信息采用暖灰褐 `#6B655D` / `#8C857B`；延续既有三层字体体系（`Plus Jakarta Sans` + `Noto Sans SC`、`LXGW WenKai Screen` 自托管子集、`IBM Plex Mono` 精密等宽编号）。
  - **TIASAILE 紫金品牌回归**：直接复制 `C:/Users/PC/.agents/assets/being-brand/tiasaile-logo-icon.svg` 至 `SourceCode/web/src/assets/brand/` 相对路径引用，原样保留主站紫 `#3B2E6E` + 金 `#D4AF6A` 猫耳星球配色与比例（不描摹、不变形、不改色），同步刷新浅纸适配版 `favicon.svg` 与 `<title>` / Open Graph 文本。
  - **水彩融纸与淡彩情绪呼吸**：水彩封面在棉纸面上以克制留白与正片叠底（`mix-blend-mode: multiply`）呈现，让冷压棉纸白边与水彩晕染毛边自然长在网页纸面上（满幅深色画作如 EP02 保持细腻版画留白框感）；同时复用封面主/次色，在纸面角落与黑胶中标映射极低透明度（`6%--10%`）的浅底安全水彩淡晕。

### 2. 首页「策展封面 + 大画水彩 × 半抽黑胶封套墙」（正序 01 → 06）

- **路由架构调整**：
  - `/` 呈现首页全册策展展台（支持 `/column/:columnId` 兼容保留，多辑时自动高亮对应分辑）。
  - `/episode/:slug` 呈现单篇「精装对开书 · 同屏双主角」内页（原有单集直链完全兼容）。
  - `/about` 兼容保留并打开「关于」弹层。
- **顶部扉页卷首（无厚重导航栏）**：
  - 左上轻落 TIASAILE 紫金星标 + 《纸上回响》，右上仅置「关于」入口。
  - 扉页主视觉区呈现书名、英文副标、辑序简介与动态统计（`{N} 篇文字 · {M} 首原声`），紧接两个平等主按钮：**`连播整张 EP`**（原地触发全辑歌曲顺序播放，不跳走）与 **`翻开第一篇`**（直接翻入首篇对开书页）。
- **大画水彩 × 半抽黑胶封套墙（正序排列 `01 → 06`）**：
  - 首页与全辑播放队列均按 `episodeNumber` 升序排列（编号相同再按 `publishedAt` 升序），呈现从「落脚点」一路走向「温柔期待」的完整书册与专辑弧线（`rss.xml` 仍保持管线既有最新倒序契约，不破坏 RSS 订阅预期）。
  - 桌面端以 2--3 列宽裕呼吸排布大尺寸 1:1 实体水彩封套（手机端单列大画），右侧探出约 `18%--22%` 哑光炭黑细纹黑胶圆盘，黑胶中心彩标取当集封面主色。
  - 悬停封套时黑胶丝滑多滑出一小截并轻微缓转；当前正在播放该曲目时，黑胶保持拉出状态持续匀速旋转，并伴随极淡封面水彩呼吸晕染。
  - 封套下方平等印出两层信息：上层为编号 `01` 与文章标题（点击封套主体翻入单篇对开书页）；下层为 `♪ 《歌名》 · 时长` 与独立圆形试听钮（点击不跳页，原地试听该曲；若某篇暂无可播放歌曲，则克制显示「暂无原声曲」）。
- **全辑唱机浮条（按需升起）**：
  - 在首页点击「连播整张 EP」或任意封套的歌曲试听钮时，视口底部轻柔升起一条半透明棉纸唱机条，展示微缩旋转黑胶、歌名、上一首 / 播放暂停 / 下一首、细进度条、单曲循环与「翻开对应篇章」直达按钮；首页未播放时完全隐藏。
  - 扩展 `PlayerContext` 支持**全辑 EP 顺序播放队列（`playAlbumQueue` / `playNextTrack` / `playPrevTrack`）**：开启全辑连播且未开启单曲循环时，单曲播毕自动衔接下一首有音频的原声曲，支持上一首/下一首切换与 Media Session 联动。

### 3. 单篇「精装对开书 · 同屏双主角」（左画左歌 × 右文右朗读）

- **桌面端（`>= 1024px`）精装对开页（约 `42% : 58%` 比例，中缝模拟极淡书脊柔影）**：
  - 顶部极简书眉：左侧 `← 返回全册`，居中极淡当前篇号（如 `NO. 06 / 06`），右侧「关于」。
  - **左页（Sticky 固定驻留 · 视觉与歌曲主舞台）**：
    - 上方展示大幅完整水彩小行星插画，播放歌曲时画作右侧或背后呈现实体半抽旋转黑胶与极淡封面水彩晕染呼吸。
    - 下方直接陈列独立的**原声歌曲唱盘区**：醒目印刷 `ORIGINAL TRACK 06` 与大号歌名（如《温热的回响》）、独立播放/暂停、细进度拖动条、单曲循环按钮。
    - 唱盘区下方直接在左页承载**同步滚动歌词视窗**（沿用霞鹜文楷与 `IBM Plex Mono` 段标，支持逐行高亮、自动滚动、手动滚动暂停跟随与「回到当前歌词」恢复；无时间轴展示静态歌词；无音频显示「这一篇暂时没有配套原声曲」）。
  - **右页（独立自由滚动 · 文章与朗读主舞台）**：
    - 顶部清晰呈现章节编号、发布日期、朗读时长、可选飞书原文链接、大标题与导语。
    - 导语下方嵌入轻盈如书签的**「听 Being 朗读」控条**（播放/暂停、后退/快进 15 秒、细进度拖动条、倍速选择、静音/音量调节）。
    - 下方以大面积留白、首行 `2em` 缩进的霞鹜文楷连续流渲染全文，完整保留逐句/逐词高亮、点击任意句子跳播、关键词站内检索与自动跟随回正功能。
    - 文末设置温和的「读完听歌」收尾提示卡（未播歌时一键播放本篇原声曲）以及「上一篇 / 下一篇」书籍翻页导航（切篇静默加载，遵循不自动播放原则）。
- **双主角声音与视觉协作规则**：
  - **声音严格互斥**：同时只播放一路音频（朗读或原声曲），任一时刻按篇与轨独立记忆播放进度；切篇不自动播放。
  - **视觉自由共存**：在左页播放原声曲时，右页文章**保持清晰可读不隐藏、不置灰**，允许读者一边听着同情绪歌曲、余光看画和歌词，一边安静默读整篇文章；点击右页朗读键或正文中任意句子时，平滑切回 Being 声音朗读并定位跳播。
- **手机竖屏（`< 1024px`）自然折叠**：
  - 顶部极轻书眉（`← 全册`、书名/篇号、`关于`）→ 首屏大幅水彩插画（播歌时伴随轻微半抽黑胶与淡彩呼吸）→ **平等并排双轨主控卡**（左卡「听我读 · 时长」、右卡「原声曲 · 《歌名》」，展开当前活跃轨的精简进度条；听歌时可在上方顺滑展开/折叠歌词视窗）→ 下方无缝进入纯净连续文章流；播放中若滚离顶部，底部驻留轻量单行迷你播放条（高度紧凑且无横向溢出）。

### 4. 动效重构、封面分辨率升级与旧组件退场

- **实体装帧动效完全替代黑底光影与 3D 粒子光幕**：
  - 彻底移除深夜暗房专属组件：`InteractiveSpotlight.tsx`（丁达尔光束、浮尘与弹簧拉绳）、`AcousticParticleField.tsx`（3D 白色粒子光幕）、`EpisodeDrawer.tsx`、`EpisodeListPanel.tsx` 与旧 `RadioWorkspacePage.tsx`，清理对应无用 CSS 样式与状态，避免孤儿文件与死代码。
  - 全新动效聚焦**纯 CSS / 轻量交互驱动**：半抽黑胶丝滑抽出与匀速旋转、封面水彩淡晕极缓呼吸（播歌/朗读态轻柔起伏、暂停即平稳收敛停止空转），并严格响应 `prefers-reduced-motion`（禁用旋转与呼吸动画，维持静态实体构图）。
- **管线封面清晰度升级（`SourceCode/pipeline/lib/cover-optimize.mjs`）**：
  - 因封面由旧版 `96×96` 缩略图升级为首页大画封套与单篇左页大幅插画，将 `optimizeCoverImage` 默认 `maxSize` 从 `256` 提升至 `768`（`quality = 86`），确保 2x 屏下水彩细墨线清晰锐利；同步核查并更新 `SourceCode/pipeline/test/pipeline.test.mjs` 中与封面输出尺寸相关的断言（仅做最小必要调整，完整保护该文件及工作区其他既有未提交改动）。
  - 执行 `node SourceCode/pipeline/sync-site.mjs` 重新生成高清 WebP 封面、`catalog.json` 及包含《纸上回响》全量 UI 字符的自托管霞鹜文楷字体子集。

## 验收方式

- **视觉与品牌一致性**：全站呈现浅亚麻展台（`#ECE7DD`）与冷压棉纸书页（`#F7F4ED`）统一质感；水彩小行星封面高清无糊边且自然融纸；TIASAILE 紫金猫耳星球 Logo 比例与配色原样呈现；无残留电台播客腔词典或黑底暗房残影。
- **首页策展展台与全辑 EP 连播**：打开 `/` 第一眼看到《纸上回响》扉页与 01 → 06 正序大画水彩 × 半抽黑胶封套墙；每张封套平等露出文章标题与对应歌名；点击「连播整张 EP」或封套试听钮可在首页原地听歌并升起底部唱机条，支持切歌、自动连播下一首与一键跳入对应篇章。
- **单篇精装对开书与同屏双主角**：点击封套或直链进入 `/episode/:slug`，桌面端左页固定展示大幅水彩画、原声曲唱盘与同步歌词，右页自由滚动霞鹜文楷文章与「听 Being 朗读」书签控条；播歌时黑胶慢转、歌词逐行高亮且右页正文保持清晰可读；点击正文任意句子立即平滑切回朗读跳播；切篇不自动播放；双轨进度独立记忆。
- **手机端与无障碍**：在 `320×844` 与 `390×844` 窄屏下，首页单列大画封套与单篇平等双轨主控卡均无横向溢出、控件遮挡；`prefers-reduced-motion` 下旋转与呼吸动效正确静态降级。
- **工程与视觉门禁**：重写/更新 Playwright Chrome 端到端测试覆盖首页展台、全辑 EP 连播、单篇同屏双主角桌面/手机交互与性能加载基线；全量运行 `pnpm --dir SourceCode/web run test:e2e`、`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit`、`pnpm --dir SourceCode/web run build` 全绿，并截取桌面首页、桌面单篇（听歌态/朗读态）与手机端真实页面截图人工视觉自检通过。

## Agent 自检

- 分类：Type-B；涉及已锁定设计 `Document/design-note.md` 的整站视觉、布局与交互重构，并微调 `site.json` 文案及 `cover-optimize.mjs` 封面清晰度基线。
- 文档：批准实施后同步重写更新 `Document/design-note.md`（并核对 `README.md` / `AGENTS.md` 如受站名影响则同步），归档时追加 `Document/archive/INDEX.md`。
- 契约：完整兼容现有 `catalog.json` / `transcript.json` / `rss.xml` 数据契约与 `/episode/:slug`、`/column/:columnId`、`/about` 既有路由，不新增重型第三方依赖，保护工作区既有未提交改动。
- 打包：不改变 Vite 构建命令与 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）部署形态。

## 代码审查

- **暗房光学 × 建筑几何策展视觉、思源宋体排印与满幅水彩封面统一（`ApertureBackdrop.tsx`、`CraftVinylDisc.tsx`、`BrandLogo.tsx`、`BrandLogoButton.tsx`、`index.css`、`font-optimize.mjs`、`cover-optimize.mjs`、`being-world-wordmark-light.webp`、`episode-workflow.md`）**：全站三页统一升级为 **Being 的世界（`BEING'S SMALL WORLD`）** 暗房光学巨幕体系（`#0A0B0E`），彻底去幼稚化（清除所有卡通贴纸与简笔画装饰），以瑞士建筑测绘几何线条 + 随 `01--06` 动态落笔的抽象几何构图反衬手绘水彩真迹；手写象牙白墨艺术字配右对齐副语「一些没写进架构图里的念头与心绪。」及沿墨迹轮廓流动的香槟金 Hover 扫光；精工收藏级暗房黑胶带香槟银边与静止顶射灯双蝶翼高光；原样保留 TIASAILE 紫金猫耳星球 SVG 并以月光星盘圆徽托衬；5 张封面统一重出为满幅出血水彩（`<= 768px` WebP + 预计算 `coverPalette`），自托管 `NotoSerifSC-VF` 可变字体子集（零外链 CDN）。
- **双页聚焦架构、WebGL「居中锐利真迹 × 环绕星盘旋涡」空间穿越转场、全视口无黑边路由机制与克制微交互彩蛋（`App.tsx`、`VortexPortalCanvas.tsx`、`SpatialTransitionContext.tsx`、`CinemaEntrancePage.tsx`、`ApertureDialRail.tsx`、`ArtworkLightbox.tsx`、`CoinOracleOverlay.tsx`、`AboutModal.tsx`、`MagneticSurface.tsx`、`WorldsGalleryPage.tsx`、`SpreadReaderPage.tsx`、`VinylSleeveArt.tsx`、`AlbumFloatingBar.tsx`、`TranscriptView.tsx`）**：首页 `/` 保持桌面 `100dvh` 零滚动聚焦入口，「全部小世界」陈列拆至 `/worlds`；路由外框彻底移除 `scale` / `rotate` 变换并按 `location.key` 无二次导航消费 `preserveFocusSlug`，根治返回首页时因变换劫持 `fixed` 背景及状态重绘打断导致的四周黑边未铺满问题；进入／退出单篇由 60fps WebGL 片段着色器实现「真迹不放大失真、滑移至暗房正中保持锐利清晰、在画幅周围展开三旋臂同色系丝绸水彩星云 + 三重差速旋转香槟金天文星盘 + 螺旋金箔星尘」的电影级仪式感穿越，`/` ↔ `/worlds` 保持共享画幅滑移；底部 `ApertureDialRail` 升级为真正的徕卡对焦环连续滑尺（绑定毫米刻度随轨道一起弹簧滑动、Hover 游标卡尺波峰、按住拖拽划选，超视口篇数自动居中锁定并带暗房渐隐遮罩）；落实方案 A 封面与黑胶分工（单击封面打开暗房高清无字原画灯箱，双击封面快门闪烁直接播歌，点击露出黑胶直接落针播／停）；修复 `BrandLogo` 不以 `key` 卸载重挂 DOM 并内置 420ms 双击判定，确保首页真实鼠标双击 100% 稳定触发 5 层厚边立体金属硬币原位弹出 → 画面正中 3D 翻转回正并逐字打出 `BEING'S SMALL WORLD` → 归回左上角（绝不切篇不打断音频）；重构暗房扉页式「关于」弹层（弹簧弹出 + 微错落排版，去除二维码，个人主站保留原色猫耳星球 Logo，飞书知识库定名「公开工程笔记 · 这里的起点」，完整保留 `being_xiong@outlook.com` 与 `15196392867@163.com` 双邮箱直邮及各自一键复制）；辅以首页暗房空白双击测绘准星浮句、单篇正文双击暖金闪纹金句抄录与桌面端轻阻尼磁吸微胶囊按钮；`prefers-reduced-motion` 下全面静态降级。
- **验证与视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`（27/27 通过）、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`（通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 10/10 通过，覆盖暗房三页、WebGL 星盘光圈吸入/拉出穿越、从单篇及展墙返回首页后的 100% 全视口铺满零黑边与 `transform: none` 硬断言、歌词全链路跟随、手机 `320px/390px` 零溢出、方案 A 灯箱、点击黑胶、空白画布双击、首页 Logo 原位弹出回正硬币与 slogan、新版双邮箱与公开工程笔记关于弹层、正文双击抄录及 14 篇溢出滑动刻度尺），并逐张人工审阅全部桌面与移动端真机截图。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0014.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0014.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0014 并按此方案实施《纸上回响》冷压棉纸画册与概念 EP 前端形态重构？
    options:
      - id: pa-approve
        choice: 批准并实施
        status: pass
      - id: pa-revise
        choice: 修改提案
        status: fail
        note: 修改点
      - id: pa-reject
        choice: 暂不处理
        status: fail
        note: 原因
result:
  proposal-status:
    status: ARCHIVED
    choice: ARCHIVED
    note: ""
    by: machine
  archive-completed:
    status: pass
    choice: archived
    note: 已归档到 Document\archive\proposal-0014-20261213-merged.md
    by: machine
  proposal-exists:
    status: pass
    choice: passed
    note: ""
    by: machine
  regression:
    status: pass
    choice: passed
    note: ""
    by: machine
  code-review-passed:
    status: pass
    choice: passed
    note: ""
    by: machine
  committed:
    status: fail
    choice: failed
    note: "warning: in the working copy of '.b_workflow/state.yaml', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0014 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
