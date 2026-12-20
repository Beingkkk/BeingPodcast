# proposal-0024 暗房材质触感、专属灵魂彩蛋与画色逛展升级

## 变更范围

Type-B（不改动三页版式骨架，全面升级暗房油画触感、个人灵魂彩蛋、器材物理手感、展厅画色索引、同笔手写主标题字标与暗房背景/排印画册化，共 8 项）。

1. **原画灯箱与熄灯听画「美术馆掠射侧光（Raking Light）」**（新增 `RakingLightCanvas.tsx`，接入 `ArtworkLightbox.tsx` 与 `DarkroomImmersionOverlay.tsx`）：
   - 仅在打开高清灯箱或「熄灯听画」时惰性基于当集原画亮度计算离屏 `192×192` Sobel 法线凹凸图（按 URL 缓存，零首页与卡片墙开销）；
   - 桌面鼠标或触摸在画幅上缓慢移过时，实时渲染一束低角度暖色美术馆掠射侧光，让厚涂油画笔触迎光脊微亮、背光面落出微影；指针移出画幅自动淡出并停止 `rAF`，`prefers-reduced-motion` 下静默降级。
2. **专属灵魂彩蛋「架构底稿透视（Blueprint X-Ray）」**（新增 `BlueprintXRayOverlay.tsx`，惰性挂载于 `App.tsx` 并扩展首页顶栏 `BEING'S SMALL WORLD` 独立三击热区）：
   - 仅限桌面宽屏（`>= 1024px`；小窗口与手机尺寸静默禁用并在缩窗时自动收起），全站三页非输入态连续敲击 `arch`（`1.8s` 内）或三击首页顶栏 `BEING'S SMALL WORLD` 文字标（与左上角猫耳星球徽章单击校准 / 双击抛硬币完全隔离）可开关「架构底稿透视」；
   - 呈现针管笔工程蓝图网格、黄金比例辅助线、真实测量的当前页面结构模块框注、当集封面 5 色真实颜料 RGB / HEX 配方、播放态实时 Web Audio 频段能量读数与篇目结构信息，右下角压印「架构图在外面，这里是留白」；支持 `Esc`、`arch` 或点击关闭钮退出，未触发时零常驻 DOM 与零初始分包开销。
3. **首页彩蛋画布统一油画语义 +「深夜时辰私语」**（新增 `lib/circadianMood.ts`，升级 `CinemaPointerPlayground.tsx` 与 `CinemaEntrancePage.tsx`）：
   - 保留零硬线条柔焦光池、微尘轻漾、5 连击显影手记签与双击测绘准星；
   - 将单击与长按（`>= 380ms`）从早期相机曝光（`f/1.4 · EXP LOCKED`）与水彩涟漪统一为厚涂油画语境：单击绽放油画罩染光波与少量定向厚涂颜料笔点，长按蘸取当集封面真色在暗房亚麻布上按出一抹随按压时长舒展的湿光厚涂笔触与颜料 `#HEX` 读数，松手后笔触停留并经约 `6.5s` 缓慢风干消散（上限 `5` 抹防杂乱）；
   - 依据访客本地时辰（`midnight` 凌晨、`dawn` 清早、`twilight` 傍晚、`late-evening` 深夜、`day` 日间）在白墨艺术字私语队列首位注入时辰限定私语，并为凌晨/清早档叠加极克制边缘暖意微晕。
4. **文末签名交互颜料档案 + 金句「暗房油画画签」**（新增 `lib/quotePostcard.ts`、`components/QuotePostcardModal.tsx`，扩展 `lib/coverPalette.ts`、`ArtistSignature.tsx` 与 `SpreadReaderPage.tsx`）：
   - 单篇正文末尾 `Being` 手写矢量签名升级为可交互按钮：点击触发暖金笔锋逐笔重绘动画，并在落款行下方展开极轻的「油画颜料档案签」，呈现从当集封面实采的 5 抹油画颜料色块（支持点击复制 HEX 色值）与篇目落款时间（保持 `episode-colophon-date` 文本契约不变）；
   - 单篇双击任意正文句子抄录文字后，暗房轻提示延长至 `4.2s` 并附带克制的「存为画签」入口，点击后纯前端惰性以 Canvas 绘制 `1080×1440` 暗房油画明信片（含满幅厚涂油画、亚麻织纹、自托管思源宋体金句、矢量手写 `Being` 签名与 5 色颜料圆点），支持一键下载 PNG 或复制图片。
5. **器材材质物理感升级：黑胶唱盘真实惯性 + 徕卡刻度尺可选机械棘轮微响**（新增 `lib/dialDetentAudio.ts`，升级 `CraftVinylDisc.tsx` 与 `ApertureDialRail.tsx`）：
   - `CraftVinylDisc` 升级为物理角速度 `rAF` 惯性控制（零 React 高频重渲染）：起播经约 `0.42s` 扭矩平滑加速至 `20°/s`，暂停或切歌经约 `0.55s` 真实惯性滑行缓停并保留当前停驻角度，静止后彻底停止 `rAF`；`prefers-reduced-motion` 下保持零动画静态降级；
   - `ApertureDialRail` 接入纯 Web Audio 程序化合成的「镜头光圈棘轮微响」（零音频文件、零网络预拉取，默认静音），在刻度尺底部提供极克制开关，开启后切换、拖拽或步进刻度时触发细腻机械微响。
6. **第二页 `/worlds`「画色光谱索引（Oil Pigment Spectrum Bar）」**（新增 `GallerySpectrumBar.tsx`，接入 `WorldsGalleryPage.tsx` 与 `AlbumSleeveCard.tsx`）：
   - 在展厅标题区下方铺设由各篇封面真实主次色构成的极简「油画色谱带」；
   - 悬停或聚焦任意色块时，顶部实时显影对应篇号、歌名与篇名，下方画墙中对应卡片轻柔提亮、其余卡片适度退暗以形成视觉聚焦；点击色块可锁定并平滑滚动至对应作品（再次点击或点「全部色域」复原），移动端零横向溢出。
7. **重设全站个人特色主标题「Being 的世界」（方案 3：同笔手写 × 不对称落势）**（新增 `BeingWorldWordmark.tsx`，扩展 `artistSignaturePaths.ts`，统一替换 `CinemaEntrancePage.tsx` 与 `AboutModal.tsx` 中的旧版花体位图）：
   - 保留全站画角与文末落款同源的圆滑随笔手写 `Being`，彻底去除旧版童话卷尾与卡通小星星；
   - 以完全同一支圆滑随笔笔锋定制纯矢量手写路径 `WORLD_ZH_STROKES`（「的世界」），顺着 `g` 字尾势略轻半阶、自然错落滑落于右下，消除手写英文与印刷中文的割裂感，并打破工整对称横排招牌味；
   - 底沿铺陈随当集封面油画主次色呼吸染色之不对称刮刀微锋，点击时触发暖金笔锋从 `B` 一气呵成写至「界」的逐笔重绘动效（并同步延迟柔显底晕避免笔尖前残影），零位图失真且减少约 `31 kB` 首屏图片资源。
8. **全站画室斜窗天光暗墙与画册级排印收口**（`blurBackdrop.ts`、`ApertureBackdrop.tsx`、`BlueprintXRayOverlay.tsx`、`index.css`、`CinemaEntrancePage.tsx`、`SpreadReaderPage.tsx`、`TranscriptView.tsx`、`LyricsView.tsx`、`WorldsGalleryPage.tsx`、`AlbumSleeveCard.tsx`）：
   - **画室斜窗天光 × 印象派油画暗墙 × 色光暗流（方向 1 为主 + 方向 3 配合）**：清空常态穿插文字区的机械几何线与多余装饰弧线（精密轨道与网格全数收归桌面端 `arch` 透视彩蛋）；将离屏背景升级为 `256×256` 双层大尺度可见笔触印象派油画暗墙与深暖墨炭 `#0B0A0C` 亚麻底盘；首页左上方斜切入双层呼吸「画室斜窗天光柱」并搭配「穿光显影暖金浮尘」（微尘飘入光柱点亮、离光即隐），底层叠入极缓慢流转的印象派冷暖色光暗流；`/worlds` 呈夜间美术馆顶部无缝羽化洗墙光与色光暗流，单篇分栏线改为上下渐隐暗光丝；
   - **底部「画廊黄铜游标 × 油画微色点」刻度尺样式重塑**（`ApertureDialRail.tsx`）：保留徕卡对焦环概念与全部滑动/拖拽/溢出交互，将机械灰线升级为暖黄铜渐隐光学底轨 + 跟随当前篇章滑动的焦平面当集油画微光晕；每篇刻度嵌入提纯油画颜料微珠（与 `/worlds` 光谱带呼应），游标针升级为香槟金收尖笔锋针配颜料菱点，步进钮与底栏去硬框、改用宣纸白纤雅章回注脚；
   - **画册级文字与排印统一**：借助自托管 `Noto Serif SC` `200..900` 可变字重与 OpenType `palt` 标点挤压特性，将三页文章主标题统一降重至 `380` 纤雅字重配宣纸象牙白 `#F2EDE2` 以呼应随笔手写主标题；单篇导语、副语、实时字幕与原声曲名统一归入思源宋体；长文正文采用暖纸墨 `#DBD5C8` 并开启中文全角标点光学收紧；歌词舞台按距离当前唱词的远近展开 4 档透明度景深淡出并弱化段落标签。

---

## 验收方式

- **原画掠射侧光**：打开首页或单篇高清灯箱与「熄灯听画」，指针在画幅上移动时 `raking-light-canvas` 进入 `active` 并产生随画作笔触起伏的真实非零高亮/阴影像素，移出后平滑归零；
- **架构底稿透视**：在任意页敲击 `arch` 或三击首页顶栏 `BEING'S SMALL WORLD` 弹出 `blueprint-xray-overlay`，展示结构网格、当集真实 5 色 RGB/HEX 配方、音频状态与「架构图在外面，这里是留白」印记，按 `Esc` 或再敲 `arch` 干净关闭，且不干扰猫耳星球 Logo 单击/双击硬币彩蛋；
- **油画彩蛋画布与时辰私语**：首页空白区单击与长按渲染厚涂油画笔触并呈现 `data-playground-style="impasto-oil"`、`data-hold-active` 与松手停留干燥效果，点击白墨艺术字展示含时辰限定句的暗房私语；
- **文末签名与金句画签**：单篇页点击文末 `Being` 签名展开 5 色颜料档案且 `episode-colophon-date` 文案不受污染；双击正文句子后点击轻提示「存为画签」成功打开 `quote-postcard-modal` 并渲染有效 PNG 预览与下载能力；
- **黑胶惯性与刻度尺棘轮音**：暂停正在播放的黑胶时进入 `data-vinyl-physics="coasting"` 后优雅停稳；首页刻度尺默认静音，点击开关后切换刻度无异常且首屏仍保持零音频文件预拉取；
- **画色光谱索引**：`/worlds` 渲染全部篇章对应的色谱块，悬停/点击色块准确联动高亮对应 `AlbumSleeveCard` 并在 `390px` 移动端零横向溢出；
- **全量回归与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并亲自审阅真机渲染截图。

## Agent 自检

- **分类**：Type-B；需同步更新 `Document/design-note.md`（不改变后端管线与 `catalog.json` / `transcript.json` 数据契约）。
- **文档**：落地验证后同步更新 [design-note.md](../design-note.md)，待 Being 验收确认后再执行归档。
- **契约与打包**：零新增 npm 依赖、零新增构建命令、零外部付费 API，完全基于 Web Audio / Canvas 2D / SVG 原生能力并按需懒加载重型弹层。

## 代码审查

- **原画灯箱与熄灯听画「美术馆掠射侧光」（`RakingLightCanvas.tsx`、`ArtworkLightbox.tsx`、`DarkroomImmersionOverlay.tsx`）**：核对按需 `lazy` 分包（`2.27 KB` gzip），仅在灯箱或「熄灯听画」开启时对当前封面离屏 `192×192` 计算 Sobel 法线凹凸场并按 URL 缓存（上限 16）；指针滑过画幅实时渲染低角度暖色掠射高光与背光微影，移出画幅平滑淡出并立即停止 `rAF`，`prefers-reduced-motion` 静默降级。无阻塞问题。
- **全站灵魂彩蛋「架构底稿透视」（`BlueprintXRayOverlay.tsx`、`blueprintTrigger.ts`、`App.tsx`、`CinemaEntrancePage.tsx`）**：核对懒加载独立分包（`3.75 KB` gzip）零污染首屏，严格限定桌面宽屏（`>= 1024px`），小窗口与手机尺寸静默不触发并在缩窗时自动收起；桌面端非输入态敲击 `arch` 与首页顶栏 `BEING'S SMALL WORLD` 独立三击热区均正常开关，与左上角猫耳星球 Logo 单击校准 / 双击 3D 硬币彩蛋零冲突；准确读取首页 `data-focused-slug` 或单篇路由展示 5 色实采油画颜料配方、页面结构测绘框、实时音频总线状态（静默时零空转）与「架构图在外面，这里是留白」落款，`Esc` / `arch` 干净关闭。无阻塞问题。
- **首页油画彩蛋画布与时辰私语（`CinemaPointerPlayground.tsx`、`circadianMood.ts`、`CinemaEntrancePage.tsx`）**：核对彻底统一厚涂油画语境（`data-playground-style="impasto-oil"`），单击绽放油画罩染光波与定向厚涂微笔点，长按 `>= 380ms` 蓄色出湿光厚涂笔触与颜料 `#HEX` 读数，松手后停留并经约 `6.5s` 缓慢风干消散（上限防堆叠）；`getCircadianMood()` 按本地时辰在白墨艺术字私语首位注入时辰限定短句并为凌晨/清早叠加极轻边缘暖晕。无阻塞问题。
- **文末签名颜料档案与金句「暗房油画画签」（`ArtistSignature.tsx`、`coverPalette.ts`、`quotePostcard.ts`、`QuotePostcardModal.tsx`、`SpreadReaderPage.tsx`）**：核对点击文末 `Being` 签名触发暖金笔锋逐笔重绘并在 `episode-colophon-date` 之外展开 5 色颜料样本抽屉（保持 `episode-colophon-date` 文本契约 100% 不变，支持一键复制 HEX）；双击正文句子后轻提示驻留 `4.2s` 并附带「存为画签」入口，按需懒加载 `QuotePostcardModal`（`5.15 KB` gzip）纯前端 Canvas 输出 `1080×1440` 无水印暗房油画明信片（含思源宋体、亚麻底纹、5 色颜料点与矢量手写签名）。无阻塞问题。
- **黑胶唱盘惯性与刻度尺机械棘轮微响（`CraftVinylDisc.tsx`、`dialDetentAudio.ts`、`ApertureDialRail.tsx`）**：核对 `CraftVinylDisc` 升级为物理角速度 `rAF` 惯性控制（零 React 高频重渲染，起播扭矩平滑提速、暂停惯性滑行缓停并保留当前停驻音槽角度，静止自动停转 `rAF`，`prefers-reduced-motion` 静态降级）；`ApertureDialRail` 接入纯 Web Audio 合成的默认静音机械棘轮微响，零外部音频文件与零首屏网络预拉取。无阻塞问题。
- **`/worlds`「画色光谱索引」（`GallerySpectrumBar.tsx`、`WorldsGalleryPage.tsx`）**：核对首轮视觉自检暴露的两处缺陷已彻底修复 -- 将卡片聚焦提亮与退暗透明度改为由 `motion.div` `animate` 驱动（根治内联样式覆盖 Tailwind 退暗类的问题），并在色谱条上适度提纯封面油画颜料饱和度；悬停/点击色块精准联动高亮对应作品、柔暗其余作品并平滑定位，桌面与 `390px` 移动端均零横向溢出。无阻塞问题。
- **全站「同笔手写 × 不对称落势」矢量主标题（`BeingWorldWordmark.tsx`、`artistSignaturePaths.ts`、`CinemaEntrancePage.tsx`、`AboutModal.tsx`）**：核对 `Being` 与「的世界」出自同一圆滑随笔矢量路径体系，顺 `g` 字尾势错落自然滑落，彻底消除手写英文与印刷中文的割裂感与旧版童话星标，首页与「关于」弹层保持 `<h1>` 可访问标题语义与点击暗房私语完整可用，重绘期间底晕延迟柔显无笔前残影，桌面 `100dvh` 与 `390px` 移动端均无溢出。无阻塞问题。
- **全站画室斜窗天光暗墙、黄铜油画游标尺与画册级排印收口（`blurBackdrop.ts`、`ApertureBackdrop.tsx`、`ApertureDialRail.tsx`、`BlueprintXRayOverlay.tsx`、`index.css`、`TranscriptView.tsx`、`LyricsView.tsx` 与三页入口）**：核对常态背景已清空所有穿插文字区的机械几何线与孤立弧线（精密轨道与网格仅在桌面端 `arch` 架构透视中显影），呈现 `256×256` 可见宽刷油画暗墙、左上方双层画室斜窗天光柱与穿光显影暖金浮尘、慢流印象派冷暖色光暗流及 `/worlds` 无缝羽化洗墙光；底部刻度尺升级为暖黄铜渐隐底轨、焦平面微光晕、每篇油画颜料微珠、香槟金收尖笔锋游标针与无框步进微钮，7 篇常规态、14 篇溢出滑动与 `320px/390px` 移动端均零溢出；`Noto Serif SC` `380` 可变字重标题、`palt` 中文全角标点挤压、导语统一宋体与歌词 4 档景深淡出视觉协调。无阻塞问题。
- **全量回归与视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `32/32` 通过；`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build`）通过；`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome `17/17`）全绿；`git diff --check` 无空白缺陷；已逐帧审阅真机截图（架构底稿透视、原画掠射侧光、首页湿光厚涂笔触与棘轮声开关、文末金锋签名与 5 色颜料档案、`1080×1440` 暗房油画金句画签，以及桌面与 `390px` 移动端 `/worlds` 画色光谱索引联动效果），工作区既有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0024.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0024.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0024（暗房材质触感、专属灵魂彩蛋与画色逛展升级）？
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
    note: 已归档到 Document\archive\proposal-0024-20261220-merged.md
    by: machine
  proposal-exists:
    status: pending
    choice: ""
    note: ""
    by: machine
  regression:
    status: pending
    choice: ""
    note: ""
    by: machine
  code-review-passed:
    status: pending
    choice: ""
    note: ""
    by: machine
  committed:
    status: pending
    choice: ""
    note: ""
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 确认四个高质感彩蛋方向与材质物理感/画色光谱索引均可落地
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
