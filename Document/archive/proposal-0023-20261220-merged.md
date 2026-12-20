# proposal-0023 隐秘手写画角落款与文末手稿落款

## 变更范围

Type-B（不改动三页版式骨架、封面原图与常规封面纯净基线，仅在「停下来赏画与读完全文」的三处私密时刻加入同源蘸水笔前端独立矢量落款）。

1. **同源蘸水笔前端矢量落款组件（新增 `ArtistSignature.tsx`）**：
   - 参照首页白墨手写主标 `being-world-wordmark-light.webp` 中 `Being` 的蘸水笔笔锋、连笔倾斜角与收锋走势，精修出一支轻盈克制的矢量 SVG `Being` 笔迹，配套同笔意极短两位年份 `'YY`（由 `createdAt || publishedAt` 自动解析，如 `Being '26`；画角绝不印出完整年月日）。
   - 提供两套克制形态：
     - `variant="canvas"`：仅挂载于 **原画高清灯箱（`ArtworkLightbox.tsx`）** 与 **熄灯听画（`DarkroomImmersionOverlay.tsx`）** 的 `1024px` 大画幅画角；首页 `/`、`/worlds` 画墙、单篇常规画框、`mini` 黑胶圆标与星涡转场全部维持 100% 无字纯净；不修改封面原始图片文件，零污染四边采色。
     - `variant="colophon"`：挂载于 **单篇阅读页（`SpreadReaderPage.tsx`）** 正文末尾既有落款位（`episode-colophon-date`），与原有的油画刮刀笔锋引线及完整日期 `写于 YYYY.MM.DD` 优雅并置，形成「画角简签年份、文末完整记日」的首尾呼应。
2. **默认右下角 + 按单集可选左下角 + 画角明暗自适应融合（`coverPalette.ts`、`podcast.ts`、`sync-site.mjs`、`ep-07`）**：
   - 在 `episode.json`、`catalog.json` 与前端 `EpisodeItem` 中新增完全向后兼容的可选字段 `coverSignatureCorner?: 'bottom-right' | 'bottom-left'`：缺省默认落在**右下角（`bottom-right`）**，支持按单集构图留白切至**左下角（`bottom-left`）**；本轮为第 07 篇（`ep-07-standing-on-the-shore`）配置为 `bottom-left`（沉静落入左下暗石堤影中，避开右下高反差亮浪花），第 01--06 篇沿用默认右下角。
   - 在 `coverPalette.ts` 新增按需轻量的画角明暗采样器 `sampleCoverCornerTone(coverUrl, corner)`（带内存缓存与跨域安全降级），仅在打开灯箱或熄灯听画时采样目标画角局部亮度：暗底使用浅暖象牙颜料色、亮底使用深暗部颜料色，结合柔和混合模式融进厚涂笔触；常态以低存在感（约 `0.32--0.36`）静静待在画角，指针悬停画幅时微亮至约 `0.64--0.68`，不做重复播放的书写动画，`prefers-reduced-motion` 下保持纯静态呈现。
3. **管线透出、单测与设计文档同步**：
   - `SourceCode/pipeline/sync-site.mjs` 的 `buildCatalogEpisode()` 透出合法的 `coverSignatureCorner`（缺省或非法值静默省略），`SourceCode/pipeline/test/pipeline.test.mjs` 补充对应单测，并同步更新 `SourceCode/web/public/data/catalog.json`；
   - 落地验证后同步更新 [design-note.md](../design-note.md) 与 [architecture.md](../architecture.md)。

---

## 验收方式

- **常规界面 100% 纯净**：首页 `/`、`/worlds` 画墙与单篇左页常规画框均不渲染任何画角落款；
- **原画高清灯箱与熄灯听画画角隐签**：
  - 默认单集（如 EP06）在右下角可见静静融于画面的 `Being '26` 矢量落款；
  - 第 07 篇（EP07）按单集配置落在左下暗石堤角；
  - 悬停画幅时落款平稳微亮，无书写动画干扰，桌面端与 `390px` 移动端比例克制无裁切；
- **单篇文末手稿落款**：单篇正文末尾同时呈现同源手写 `Being` 矢量签名、刮刀引线与 `写于 YYYY.MM.DD`，桌面与 `390px` 移动端排布匀称零溢出；
- **自动化回归与视觉自检**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并亲自审阅桌面与移动端真机截图。

## Agent 自检

- **分类**：Type-B；涉及 `Document/design-note.md` 与 `Document/architecture.md` 的可选字段契约扩展。
- **文档**：落地验证后同步更新 [design-note.md](../design-note.md) 与 [architecture.md](../architecture.md)，待 Being 验收定稿后再按需归档。
- **契约与打包**：新增 `coverSignatureCorner` 为纯可选字段，完全向后兼容既有单集与构建命令；零新增第三方依赖、零付费外部调用、不改动封面原图。

## 代码审查

- **小巧圆滑随笔风手写矢量落款组件（`ArtistSignature.tsx`、`artistSignaturePaths.ts`、`media.ts`）**：核对按 Being 两轮实拍手感反馈，彻底摒弃艺术体字标感与尖锐书法细锋，重写为纯 C1 连续三次贝塞尔圆端单线路径（`stroke-linecap="round"`，`Being` 与配套 `'`、`0--9` 数字，跨端零字体回退），并将画角体量进一步收紧至 `w-[11%]`（`50px--64px`），独立懒加载分包压缩至 `3.79 kB` gzip，首页首屏零新增体积；`formatEpisodeShortYear()` 仅解析 `createdAt || publishedAt` 后两位年份（`'26`），缺省/非法日期回退为空串仅渲染 `Being`，零异常。无阻塞问题。
- **画角自适应采色与三处私密落款集成（`coverPalette.ts`、`ArtworkLightbox.tsx`、`DarkroomImmersionOverlay.tsx`、`SpreadReaderPage.tsx`）**：核对 `sampleCoverCornerTone()` 仅在打开灯箱或熄灯听画时对目标画角局部采样并带内存缓存与跨域安全降级，暗底自动匹配带微弱画温的浅暖象牙颜料、亮底匹配深普鲁士蓝／焦棕暗部颜料；常态低存在感（`0.44`）静静融于厚涂笔触、悬停画幅平稳微亮（`0.78`），零书写动画、`prefers-reduced-motion` 下移除过渡；单篇文末落款区采用紧凑 `20px/21px` 圆滑随笔签名配无文本节点的 `2.5px` 视觉圆点分隔，完整保持既有 `episode-colophon-date` 精确日期文本契约；首页 `/`、`/worlds` 与单篇左页常规画框均零签名元素。无阻塞问题。
- **管线透出、单集角位与文档同步（`sync-site.mjs`、`podcast.ts`、`ep-07/episode.json`、`pipeline.test.mjs`、`design-note.md`、`architecture.md`）**：核对 `normalizeCoverSignatureCorner()` 严格仅透出 `'bottom-left' | 'bottom-right'`，缺省与非法值静默省略，完全向后兼容既有单集；EP07 已配置 `bottom-left` 并完成 `sync-site.mjs` 目录同步；设计基线与架构契约已同步更新且未改动版本块；临时调试目录均已清理，工作区既有未提交改动完好保留。无阻塞问题。
- **验证与视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs` `32/32` 通过；`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build` 通过；Playwright Chrome 全量 `16/16` 回归通过且本轮重绘随笔笔迹后复跑定向落款端到端用例通过；亲自逐帧审阅最新版 EP01 右下角常态／悬停灯箱、EP07 左下角暗石堤灯箱与熄灯听画、桌面与 `390px` 移动端文末手稿落款及移动端灯箱真机截图，小巧圆润无溢画，全部通过。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0023.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0023.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0023（隐秘手写画角落款与文末手稿落款）？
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
    note: 已归档到 Document\archive\proposal-0023-20261220-merged.md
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
    note: Being 批准隐秘手写画角落款与文末手稿落款方案
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
