# proposal-0019 首页指针交互升级为「暗房柔焦显影光池 × 空气微尘轻漾」并根治发版缓存黑屏

## 变更范围

Type-B（视觉微调）+ 附带 Type-C（线上缓存与静态资源 404 防护根治）。

1. **首页指针交互去硬线化（`CinemaPointerPlayground.tsx` + `design-note.md`）**：采纳 Being 拍板的「方案 A」，彻底移除桌面指针与微尘间的直线连线与快划尾迹线条，改为完全贴合暗房水彩材质的**「无边界暗房柔焦显影光池 × 空气微尘无声让路与散景微亮」**；同时将空白处单击显影涟漪由硬实线圆环升级为柔和径向渐变水彩光波环，保留 5 连击暗房手记签、长按慢门曝光井、点击白墨艺术字暗房私语与点击小菱形随机罗盘。
2. **线上发版缓存黑屏根治（`_headers` + `_redirects` + `vite.config.ts` + `main.tsx`）**：
   - 将所有 SPA HTML 入口（`/`、`/index.html`、`/worlds`、`/episode/*`、`/column/*`、`/about`）及 `/data/*` 的缓存策略改为 `public, max-age=0, must-revalidate`（ETag 304 秒检，发新版即时生效）；
   - 将 `_redirects` 从全通配 `/* /index.html 200` 收紧为精确 SPA 路由，并通过 `vite.config.ts` 的 `closeBundle` 在 `dist/assets/`、`dist/fonts/`、`dist/media/` 自动输出最小 `404.html`（配 `Cache-Control: no-store`），确保发版后缺失的旧哈希资源返回真正 `404 Not Found` 而非被兜底成 `200 text/html` 并锁入 `immutable` 缓存；
   - 在 `main.tsx` 补充 `vite:preloadError` 防循环单次自动刷新兜底。

---

## 验收方式

- **视觉与交互验证**：桌面端在首页空白区移动鼠标仅呈现极柔和的无边界显影光池与微尘无声让路散景微亮，零直线连线、零硬尾迹；单击泛起柔和径向光波涟漪，5 连击暗房手记、长按慢门曝光、白墨私语与随机罗盘均正常；`prefers-reduced-motion` 下静默降级零报错。
- **工程与回归门禁**：`node --test SourceCode/pipeline/test/pipeline.test.mjs`、`pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build`、`pnpm --dir SourceCode/web run test:e2e` 全绿，验证 `dist/assets/404.html`、`dist/fonts/404.html`、`dist/media/404.html` 存在并人工审阅真机截图。
- **线上部署实测验证**：部署至 Cloudflare Pages（`being-podcast` / `podcast.being.net.ai`）后，实测 `GET https://podcast.being.net.ai/` 返回 `200` 且 `Cache-Control` 为 `public, max-age=0, must-revalidate`，`GET https://podcast.being.net.ai/assets/index-NONEXISTENT.js` 返回真正的 `404`（不再是 `200 text/html` + `immutable`），且页面完整无报错渲染。

## Agent 自检

- **分类**：Type-B；更新 [design-note.md](../design-note.md) 中 `CinemaPointerPlayground` 的指针交互表达（方案 A 已由 Being 明确拍板），并附带修复线上发版缓存黑屏缺陷。
- **文档**：同步更新 [design-note.md](../design-note.md)（`MH-2`、`VS-2`），归档时追加 [INDEX.md](../archive/INDEX.md) 与 `S6-change-report.md`。
- **契约与打包**：不改动媒体数据契约、前端路由与依赖；仅优化 Cloudflare Pages 缓存头与子目录 `404.html` 构建钩子。

## 代码审查

- **方案 A 暗房柔焦显影光池与微尘轻漾（`CinemaPointerPlayground.tsx`、`CinemaEntrancePage.tsx`、`design-note.md`）**：核对已彻底清除所有粒子直线连线与快划尾迹代码；桌面移动仅绘制双层无边界径向显影柔光与 22 颗空气微尘无声让路散景微亮；单击与 5 连击涟漪均采用 `screen` 柔和径向环带渐变（零硬边实线）；长按曝光环透明度柔化且成对清理全部定时器、监听器与 `rAF`，空闲自动休眠，`prefers-reduced-motion` 静态降级。无阻塞问题。
- **发版缓存黑屏彻底根治（`_headers`、`_redirects`、`vite.config.ts`、`main.tsx`）**：核对全部 HTML 入口与 `/data/*` 均改为 `public, max-age=0, must-revalidate`；`_redirects` 移除全通配 `/*` 改为精确 SPA 路由；`vite.config.ts` 的 `closeBundle` 在 `dist/assets/`、`dist/fonts/`、`dist/media/` 确定性写入最小 `404.html` 并于 `_headers` 配 `no-store`，彻底阻断缺失旧哈希 JS 被兜底返回 `200 text/html` 污染 `immutable` 缓存；`main.tsx` 新增 `vite:preloadError` 10 秒防循环单次自愈重载。无阻塞问题。
- **验证与真机视觉自检证据**：`git diff --check` 无空白问题；`node --test SourceCode/pipeline/test/pipeline.test.mjs`（29/29 通过）、`pnpm --dir SourceCode/web run build`（`tsc --noEmit && vite build` 通过，且 `dist/assets/404.html`、`dist/fonts/404.html`、`dist/media/404.html` 均已生成）、`pnpm --dir SourceCode/web run test:e2e`（Playwright Chrome 13/13 通过）；逐帧审阅 `desktop-cinema-hover-soft-bokeh.png`、`desktop-cinema-streak-note.png` 与 `desktop-cinema-longpress-exposure.png` 真机截图，确认全程零硬线条与零尾迹、柔焦水彩光潮与暗房质感高度统一，工作区原有未提交改动完好保留。

review-verdict: pass

<!-- BEGIN_BWF_STATE -->

```yaml
verify:
  - id: proposal-exists
    desc: 提案已落盘
    run: node -e "require('node:fs').accessSync('Document/changes/proposal-0019.md')"
  - id: regression
    desc: 端到端测试、管线测试、类型检查和生产构建通过
    run: pnpm --dir SourceCode/web run test:e2e && node --test SourceCode/pipeline/test/pipeline.test.mjs && pnpm --dir SourceCode/web exec tsc --noEmit && pnpm --dir SourceCode/web run build
  - id: code-review-passed
    desc: 代码审查通过
    run: "node -e \"process.exit(/^review-verdict:\\s*pass$/m.test(require('node:fs').readFileSync('Document/changes/proposal-0019.md','utf8')) ? 0 : 1)\""
  - id: committed
    desc: 改动已提交
    run: git -c safe.directory=F:/Developer/BeingPodcast diff --quiet && git -c safe.directory=F:/Developer/BeingPodcast diff --cached --quiet
    degrade_if_no_git: agent-self-report
human_verify:
  - id: proposal-approved
    ask: 是否批准 proposal-0019（方案 A 去硬线柔焦显影光池与微尘轻漾 + 发版缓存黑屏彻底根治）？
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
    note: 已归档到 Document\archive\proposal-0019-20261214-merged.md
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
    note: Being 明确选定方案 A 并要求完成发版缓存根治与部署推送
    by: user
    choice_text: 批准并实施
```

<!-- END_BWF_STATE -->
