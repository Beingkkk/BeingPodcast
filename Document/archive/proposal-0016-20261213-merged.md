# proposal-0016 文章朗读封面升级为「四边真色水彩漫洇 × 微幅暗房显影」

## 变更范围

Type-B。微调 [design-note.md](../design-note.md) 中 `MH-1`、`MH-4` 及 `VS-4` 关于**文章朗读态封面节奏表达**的视觉方案：彻底移除朗读态的金色光晕、亮白发光画框与金色角标，升级为取自画作四条真实边缘色彩的**「四边真色水彩漫洇（Painterly Pigment Bleed）+ 画作本体微幅暗房显影呼吸」**。

完整保留 `proposal-0015` 已确认并归档的全部成果：音乐播放态的黑胶碟片折光律动与香槟金节拍洒光（单篇页与首页 `/` 同步生效）、单篇播放页「左驻留声光画境与统一双轨控台 × 右舒展正文／歌词舞台」布局、实时音频分析底座与全部管线／数据契约，不引入第三方依赖，完整保护工作区既有未提交改动。

核心美学动机：拉开双主角材质语汇 -- **音乐黑胶表达「光与星尘」**（黑曜石、顶射灯折光、香槟金节拍涟漪与微尘），**文章画作表达「水与颜料」**（每幅画作四边各自的真实水彩颜料随人声语流向暗房漫洇与退潮），告别套在纸本水彩画外的统一金色灯带感。

### 1. 封面四边真实颜料采样器（`src/lib/coverPalette.ts`）

- 新增轻量离屏采样函数 `extractCoverEdgeColors(coverUrl?: string): Promise<CoverEdgeColors>`（与现有 `extractCoverPalette` 同源，按 `coverUrl` 内存缓存并并发去重，零外部依赖，不改动管线与 `catalog.json`）。
- 封面加载完成后，在 `32×32` 离屏 Canvas 上分别采样画作**上、右、下、左四条外缘带（宽约 15%）**，每条边均分 3 段共提取 **12 个贴合真实构图的边缘颜料色**（如 EP01 顶边采出深靛星空蓝、底边采出提灯暖沙琥珀；EP06 顶边采出晚霞粉紫、左下采出暖窗琥珀、右下采出草木暖黄）。
- 对过暗死黑像素自动剔除，并对过低明度／过低饱和像素施加温和的暗房可见度保护（保持水彩本色温润、绝不漂白成刺眼霓虹）；采样失败时优雅回退至现有 `coverPalette.primary / secondary`。

### 2. 四边真色水彩漫洇与水痕潮汐（`src/components/RhythmLightStage.tsx`）

- **彻底告别朗读态金光与亮框**：移除朗读模式中所有 `#D4AF6A` / `#F6E0B2` 金色混色、高亮度发光画框描边与金色星尘粒子。
- **12 锚点真色水彩雾染漫洇（Organic Watercolor Pigment Wash）**：
  - 沿画作上、右、下、左四条边对应的 12 个真实边缘色锚点，绘制多层柔和、低明度、带独立慢速有机形变与轻微漂移的**水彩颜料漫洇云团**（以温润水洗质感向暗房背景渗透，而非刺眼 `screen` 强光叠加）；
  - 实时跟随 `audioRhythm.ts` 的人声包络（`voiceLevel` / `voiceCadence` / `speechPeak`）：Being 开口朗读、语势上扬时，四边各自的真实颜料像湿水彩滴入暗房深水一样缓缓向外漫洇舒展；遇句末停顿与气口时，颜料雾气顺势温柔退潮收拢，画框外缘恢复静谧利落。
- **细腻湿边水痕轮廓（Wet-Edge Waterline Tide）**：
  - 随语流起伏，在漫洇前沿勾勒 1--2 层极其柔和、带轻微手绘不规则起伏的**同色系半透明水彩湿边水痕**（取对应边缘真色，极低不透明度且无霓虹发光），呈现水彩在纸面干湿交界处的纸本呼吸韵律。
- **安全边界与无障碍降级**：继续保持外层扩展定位容器 + 内层 100% Canvas 及外沿 `destination-in` 柔焦渐隐，杜绝矩形硬边裁切；暂停自动平滑退潮并停止 `rAF`；`prefers-reduced-motion` 下定格静态单帧柔和四边真色水彩底晕，零空转。

### 3. 画作本体极克制暗房显影呼吸（`src/components/VinylSleeveArt.tsx` + `SpreadReaderPage.tsx`）

- 朗读播放时，黑胶继续安静收拢停转；画作四角测绘 L 标保持沉静中性象牙细线（不再变金光），移除朗读态画框的亮白发光边框与强外投影；
- 为画作图片本体加入极克制的**暗房显影呼吸**：随 `--rhythm-voice` 产生细微亮度与色彩温润度浮起（约 `+4.5%` 显影亮度与 `+6%` 饱和度微呼吸），让声音响起时画作微微从暗房显影透亮、气口停顿时沉回静谧，与四边漫洇出的真色颜料浑然一体。
- 音乐播放态（黑胶碟片折光 + 节拍洒光，单篇与首页 `/` 同步）保持完整不变。

## 验收方式

- **视觉材质区分与真实真色采样**：打开不同色温单篇（如冷色调 EP02 与暖色调 EP06）并播放文章朗读，确认封面四周漫洇出的颜料分别忠实匹配各幅画作上、下、左、右四条边的真实色彩，彻底无金色光罩、金色角标与亮白灯带框；画作随朗读语流缓慢显影与四边洇染，停顿时温和退潮，且绝不干扰右侧思源宋体夜读。
- **双模式对照与动态验证**：同篇切换播放原声曲时，黑胶滑出旋转并保持既有香槟金节拍洒光，与朗读态「真色水彩漫洇」形成鲜明「一光一水」材质对照；Canvas 在朗读播放态随时间真实动态变化，暂停收敛清空，`prefers-reduced-motion` 正确定格静态帧且零报错。
- **工程与视觉门禁**：运行 `node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，并截取桌面单篇朗读态（冷暖色两篇对照）与移动端朗读态真实截图人工视觉自检通过。

## Agent 自检

- **分类**：Type-B；调整已锁定设计 `Document/design-note.md` 中朗读态封面的视觉表达语言，必须经 proposal 获批后实施。
- **文档**：批准并实施后同步更新 `Document/design-note.md`（MH-1、MH-4、VS-4），归档时追加 `Document/archive/INDEX.md`；不改动管线文档与数据契约。
- **契约**：不改动 `catalog.json` / `transcript.json` / `rss.xml` 与既有路由，不新增依赖，保护工作区既有未提交改动。
- **打包**：不改变构建命令、产物路径或 Cloudflare Pages 部署形态。

## 代码审查

- **封面四边真色采样器（`coverPalette.ts`）**：核对 `extractCoverEdgeColors` 在 `32×32` 离屏 Canvas 避开最外 `1px` 抗锯齿黑边，沿上、右、下、左四条边缘带切分 12 个局部色区加权采样，并带 `edgeCache` 内存缓存、并发去重及失败优雅回退 `buildFallbackEdgeColors`；色相零偏移且温和护色防霓虹，不改动管线与 `catalog.json`，无外部依赖。无阻塞问题。
- **四边真色水彩漫洇与画作微幅显影（`RhythmLightStage.tsx`、`VinylSleeveArt.tsx`、`design-note.md`）**：核对朗读模式已彻底清除所有金色混色、发光边框、金色角标与金色闪点，改为 `source-over` 低明度 12 锚点有机水彩云团漫洇、2 层沿画框周长逐段真色插值的湿边水痕潮汐及水中散墨水雾团，叠加边缘 `destination-in` 柔焦渐隐兜底防裁切；画作图片本体仅随 `--rhythm-voice` 做极克制暗房显影微呼吸（`+5%` 亮度、`+8%` 饱和度上限）；音乐态黑胶折光与香槟金节拍洒光完整无损；暂停清空停止 `rAF`，`prefers-reduced-motion` 定格静态真色水彩底晕零空转。无阻塞问题。
- **验证与冷暖双篇真机视觉自检证据**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`（29/29 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 11/11 通过，含 `data-narration-style="watercolor-bleed"` 与朗读态动态像素变化断言）；逐帧对比审阅冷色调 EP02 朗读态（顶边星空青蓝、底边暖沙土）、暖色调 EP06 朗读态（顶边暮霞粉蓝、左下暖窗琥珀与草木黄）、`390px` 移动端朗读态及 EP02 音乐态真机截图，确认「音乐光与星尘 × 朗读水与颜料」双材质对照清晰、零金光残留、零矩形裁切与零溢出，工作区既有未提交改动全部完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0016.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0016.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0016 并按此方案将文章朗读态封面升级为「四边真色水彩漫洇 × 微幅暗房显影」？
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
    note: 已归档到 Document\archive\proposal-0016-20261213-merged.md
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
    note: "warning: in the working copy of '.b_workflow/reports/S6-change-report.md', LF will be replaced by CRLF the next time Git touches it"
    by: machine
  proposal-approved:
    status: pass
    choice: pa-approve
    note: Being 批准 proposal-0016 并实施
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
