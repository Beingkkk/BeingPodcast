# SH 架构与测试体检报告（2026-12-28）

> 本报告为 BeingPodcast 升级 BWorkflow v3.0.0 后的首次全仓只读架构与测试体检，聚焦真实改动摩擦与结构防回流，遵循「只修正在疼的、三击再抽象、增量微创」原则。

## 一、六问只读诊断结论

### 1. 依赖边
- **发现**：`SourceCode/web/src` 存在 3 条静态循环／反向依赖，其中 2 条为下层反向引用上层类型：
  - `lib/audioRhythm.ts` → `context/PlayerContext.tsx`（仅引用 `type TrackMode`）
  - `components/VortexPortalCanvas.tsx` → `context/SpatialTransitionContext.tsx`（仅引用 `type RectBox`）
  - `lib/routePreload.tsx` → `pages/WorldsGalleryPage.tsx` → `components/AlbumSleeveCard.tsx` → `lib/routePreload.tsx`（动态 `import()` 路由预加载桥，运行时无害）
- **判断**：前 2 条只需将共享类型下沉至 `types/podcast.ts` 即可零风险清零，并可固化为长期单向分层门禁；第 3 条保持现状。

### 2. 业务特化
- **发现**：`SourceCode/web/src` 与 `SourceCode/pipeline/` 均未发现针对具体单集（`ep-01`--`ep-09`）的业务硬编码或兜底特判；仅少量注释与 `generate-demo.mjs` 示例数据含样例 slug。
- **判断**：健康，无需改动。

### 3. 修改半径与抽象清晰度
- **热点 A（跨页文稿缓存重复）**：近 40 次提交中 `CinemaEntrancePage.tsx`（1,632 行，改 11 次）与 `SpreadReaderPage.tsx`（1,619 行，改 10 次）为前端最高频业务文件。两页各自维护一套独立的 24 期 `Map`（`cinemaTranscriptCache` 与 `spreadTranscriptCache`），均按 `slug` 而非带指纹的 `resolvedUrl` 缓存且缺并发去重，导致首页听朗读后「翻开这一篇」重复拉取 `transcript.json`，与 `useEpisodeLyrics.ts` 形成明显不对称。
- **热点 B（视频子工程跨期模板复制 -- 仅留档）**：`SourceCode/video/Projects/BeingSmallWorldEP02..EP08` 共 7 期合计 ~30,600 行，实测 `EP07` vs `EP08` 非空行重合率达 62%--88%（`capture` 脚本 88%、引擎 66%、组件 62%、音频构建 66%）。每新出一期需复制 4,300+ 行，但涉及 Remotion 视频工程骨架与已交付期次，超出微创体检边界，建议在制作 EP09 竖屏预告前单开一次 S6 提案抽参数化共享模板。
- **热点 C（`sync-site.mjs` 1,055 行 -- 仅留档）**：重逻辑已拆入 `lib/`，剩余流程线性清晰，现状够用。

### 4. 正交维度粘连与门禁配置漂移（高危隐患）
- **发现**：项目根 `bworkflow.yaml` 仍停留在 v1.0 早期配置：
  - `verify.S4.quality-gates-passed` 包含 `node SourceCode/pipeline/generate-demo.mjs && node SourceCode/pipeline/sync-site.mjs ...`；一旦执行 `bwf.js verify S4`，会向已有 9 期真实节目的 `SourceCode/episodes/` 写入 `ep-01-human-agent-boundary` / `ep-02-abstraction-not-vanishing` 假单集并同步污染 `catalog.json`。
  - 尚未接入已非常成熟的 `deploy-preflight.mjs` 作为 `verify.S4['arch-gates']`，也未声明 3.0.0 分层回归入口 `tests_smoke` / `tests_scoped` 与 `health` 配置。
- **发现（文档漂移 -- 仅留档）**：`Document/architecture.md` 第 1 节（L10、L12）仍残留早期「黑白一页式、物理弹簧拉绳、3D 粒子光幕、霞鹜文楷」与旧 Suno 录屏描述，建议随下次 S6 或文档整理顺手对齐。

### 5. 死重残留
- **发现**：`SourceCode/web/src` 零孤立源码文件、`SourceCode/web/package.json` 5 个运行依赖 100% 在用、`SourceCode/pipeline/lib/` 9 个工具模块 100% 在用；`deploy-preflight.mjs` 实测全绿（9 期节目，`catalog.json` 13.3 KB，核心字体 101 KB + 5 切片最大 50 KB，`media` 58.3 MiB）。
- **提示（仅留档）**：项目根目录存在未入库的 `.remotion/`（仅含 `chrome-headless-shell` 缓存，正式目录在 `SourceCode/video/.remotion/`），因涉及删目录红线，仅提醒待人确认后再清理。

### 6. 测试资产信噪比与回归分层
- **`SourceCode/pipeline/test/pipeline.test.mjs`（2,456 行 / 48 用例 / 全量耗时 4.30s）**：覆盖扎实、零慢外部依赖、4.3 秒即全绿，**现状够用，不建议拆文件**。
- **`SourceCode/web/e2e/stage-effects.spec.ts`（2,308 行 / 16 用例 / 近 40 提交修改 13 次，全仓第一热点）**：16 个跨领域端到端测试按时间顺序全部堆进单文件，单用例 100--220 行，导致任意局部前端改动都必改此巨型文件，且难以按域跑定向回归。

---

## 二、合并决策卡（待人一次拍板）

> **工作区隔离提示**：当前工作区存在未提交的业务改动（含 `voice-master`、`mix-episode`、`EP02` 视频脚本、`SourceCode/video/` 与刚升级的 BWorkflow 文件）。若批准重构，建议先由人决定是否先行提交隔离既有业务改动，再落地纯重构并单独原子提交。

### 建议执行（微创 · 高 ROI · 零功能回归）

1. **卡 1：修复 `bworkflow.yaml` 破坏性门禁并固化 `arch-gates`**
   - 从 `verify.S4.quality-gates-passed` 移除会污染真实 `episodes/` 的 `generate-demo.mjs`（脚本文件本身按历史约定保留不动）；补齐 `tests_smoke`、`tests_scoped`、`arch-gates` 与 `health` 配置。
   - 新增轻量零依赖脚本 `SourceCode/pipeline/lib/arch-gates.mjs` 接入 `verify.S4['arch-gates']`：
     - 守住 `SourceCode/web/src/lib/`（`routePreload.tsx` 除外）不反向依赖 `context/components/pages/hooks`、`types/` 不依赖非 `types/`、`components/` 不依赖 `pages/`；
     - 禁止 `SourceCode/pipeline/test` 与 `SourceCode/web/e2e` 新增 `proposal-\d+` 碎片测试文件；
     - 若 `SourceCode/web/dist/index.html` 存在，自动联动执行 `deploy-preflight.mjs` 架构与容量水位检查。

2. **卡 2：清零 Web 跨层反向依赖 + 统一跨页文稿缓存 Hook**
   - 将 `TrackMode`、`RectBox`、`SpatialFlightKind` 下沉至 `SourceCode/web/src/types/podcast.ts`（在原位置做兼容 `export type` 转发），消除 `audioRhythm ↔ PlayerContext` 与 `VortexPortalCanvas ↔ SpatialTransitionContext` 循环依赖。
   - 抽出与 `useEpisodeLyrics.ts` 对称的 `SourceCode/web/src/hooks/useEpisodeTranscript.ts`（`resolvedUrl` 键 + 24 期 LRU + 并发去重），替换 `CinemaEntrancePage.tsx` 与 `SpreadReaderPage.tsx` 的重复缓存，消除跨页二次拉取 `transcript.json`。

3. **卡 3：`stage-effects.spec.ts` 按业务域拆分（零删测试 / 零删断言）**
   - **拟调整测试清单与替代覆盖说明**：不删除任何测试或断言，仅将 `stage-effects.spec.ts` 原有 16 个用例按稳定领域平迁至 4 个文件并抽取 `e2e/helpers/catalog.ts`：
     - `cinema-entrance.spec.ts`：首页巨幕、对焦环、指针彩蛋、首页朗读与双轨浮条（原用例 1、2、4、7）
     - `spread-playback.spec.ts`：双轨朗读/歌词跟随、跨篇不断流、三态循环与静谧呼吸符（原用例 6、8、15、16）
     - `darkroom-overlays.spec.ts`：灯箱、熄灯听画、手写签名、侧光/X-Ray/画签/光谱、黑胶 B 面、检索与关于弹层（原用例 3、9、11、12、13、14）
     - `spatial-transitions.spec.ts`：审阅回归守卫、冷启 WebGL 旋涡穿越与弹窗隔离（原用例 5、10）
   - 替代覆盖：4 个新文件用例总数仍为 16（加上既有 `perf-loading` 2 个、`player-mobile` 2 个，全量保持 20/20），且可按域精准跑 `L2` 定向回归。

### 仅留档（现状够用或留待独立 S6 提案，本次不动）

- `SourceCode/video/Projects/BeingSmallWorldEP02..EP08` 跨期模板复制（~30,600 行，重合 62%--88%）：建议 EP09 预告开工前单开 S6 抽共享竖屏模板，老期冻结。
- `SourceCode/pipeline/test/pipeline.test.mjs`（2,456 行 / 4.30s）：执行极快、断言健康，暂不拆。
- `CinemaEntrancePage.tsx` / `SpreadReaderPage.tsx` / `sync-site.mjs` 其余部分：内聚度可接受，避免为拆而拆。
- 站点文案兜底字符串、`ENABLE_COMPANION_MUSIC` 常量：低频无痛，放过。
- 根目录未入库 `.remotion/` 缓存与 `Document/architecture.md` 第 1 节旧描述：留档提示。

### 附带建议（节拍开关）

- 本项目已完成 31 轮 S6 归档，实质已进入成熟演进期；可在本次体检收口时顺手执行 `bwf.js health enable` 开启周期体检节拍（默认每 8 轮变更或满 3 天且 ≥ 3 轮在自然交界点提醒）。

## 三、审查与验证摘要

- **执行清单**：按 Being 批准（`rpa-approve`）落地卡 1 + 卡 2 + 卡 3 纯重构，零业务功能变更、零删减既有测试断言，完整保留既有未提交业务改动。
  - **卡 1**：升级 `bworkflow.yaml` 至 v3.0.0（移除破坏性 `generate-demo.mjs` 调用、配齐 `tests_smoke` / `tests_scoped` / `arch-gates` / `health`），新增零依赖结构门禁 `SourceCode/pipeline/lib/arch-gates.mjs` 并补齐单测。
  - **卡 2**：将 `TrackMode`、`RectBox`、`SpatialFlightKind` 下沉至 `SourceCode/web/src/types/podcast.ts`（原处兼容转发），清零 `audioRhythm ↔ PlayerContext` 与 `VortexPortalCanvas ↔ SpatialTransitionContext` 两条循环依赖；新增共享 `SourceCode/web/src/hooks/useEpisodeTranscript.ts`（`resolvedUrl` 键 + 24 期 LRU + 并发去重），替代 `CinemaEntrancePage.tsx` 与 `SpreadReaderPage.tsx` 重复缓存并消除跨页二次拉取 `transcript.json`。
  - **卡 3**：将 2,308 行 `stage-effects.spec.ts` 按业务域无损平迁至 `cinema-entrance.spec.ts`、`spread-playback.spec.ts`、`darkroom-overlays.spec.ts`、`spatial-transitions.spec.ts` 与共享 `e2e/helpers/catalog.ts`，16 个用例逐字核验 100% 保留。
- **验证结果（全绿）**：
  - `node --test SourceCode/pipeline/test/pipeline.test.mjs`：`49/49` 通过（3.82s，含新增 `runArchGates` 4 类违规拦截单测）。
  - `pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`：零报错通过（7.55s）。
  - `node SourceCode/pipeline/lib/arch-gates.mjs`：0 项违规；联动 `deploy-preflight.mjs` 同步通过（9 期，`catalog.json` 13.3 KB）。
  - `pnpm --dir SourceCode/web run test:e2e`：全部 6 个 spec 文件 `21/21` 通过（3.0m，Chrome 真机无头实测）。
  - `node .b_workflow/bin/bwf.js verify SH`：`regression` 与 `arch-gates` 均通过。
- **只读自审**：确认仅触及清单内纯重构路径，无孤立导入、无跨层依赖回流、未擅自执行 Git 提交（等待 Being 单独指令决定是否与既有业务改动分单提交）。

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: regression
    desc: 回归测试通过（动底座建议跑 bworkflow-full-tests 全量；局部整理可替换为对应范围测试）
    run: bworkflow-full-tests
  - id: arch-gates
    desc: 结构防回流门禁通过（解析 bworkflow.yaml 的 verify.S4['arch-gates']，未配置自动跳过）
    run: bworkflow-arch-gates
human_verify:
  - id: refactor-plan-approved
    ask: 请一并审阅纯重构任务卡、拟清理/合并的测试清单（如有，含替代覆盖说明）与拟固化门禁建议（工具不代答）。
    options:
      - id: rpa-approve
        choice: 批准按清单执行
        status: pass
      - id: rpa-adjust
        choice: 调整清单后再执行
        status: fail
        note: 调整项
      - id: rpa-skip
        choice: 仅记录诊断，暂不重构
        status: pass
        note: 原因
result:
  regression:
    status: pass
    choice: passed
    note: ""
    by: machine
  arch-gates:
    status: pass
    choice: passed
    note: ""
    by: machine
  refactor-plan-approved:
    status: pass
    choice: rpa-approve
    note: 批准按清单执行卡 1 + 卡 2 + 卡 3
    by: user
    choice_text: 批准按清单执行
```

<!-- END_BWF_STATE -->
