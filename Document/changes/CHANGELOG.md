# 变更日志

- 2026-12-20 · Type-C：修复个人主站链接与展示域名缺失 `www.` 的瑕疵，将 `site.json` 的 `mainSiteUrl` 及 `AboutModal.tsx`、`WorldsGalleryPage.tsx` 兜底地址与展示文案统一修正为 `https://www.being.net.ai`（`www.being.net.ai`），并同步目录产物与补齐 Playwright 定向断言。
- 2026-12-15 · Type-C：落地移动端无损性能优化（隔离 PlayerContext 高频时间订阅与单句 memo、阅读页按断点单实例挂载与 IntersectionObserver、ApertureBackdrop 离屏预模糊与微尘/洒光图章烘焙及零回流几何缓存、VortexPortalCanvas 单例热复用与移动端降采、FLIP transform 画幅滑移、路由/弹层分包懒加载与首屏最新篇封面预加载修正）。
- 2026-12-06 · Type-C：修复 sync-site.mjs 仅同步单集声明的官网媒体文件，避免将 dist 目录下的录屏 .mp4 视频拷贝到静态站点触发 Cloudflare Pages 25 MiB 限制。
- 2026-12-01 · Type-B（proposal-0011）：小屏播放控件改为单行紧凑布局，新增 320px、390px 朗读与音乐状态的 Playwright 端到端验证。
- 2026-12-01 · Type-B（proposal-0010）：修复延续段与末段缺少首行缩进的问题，favicon 改为无字母 B 的银白电波并增加缓存版本参数。
- 2026-12-01 · Type-C：去除文稿句间叠加间距与额外字距，自然段首行缩进调整为 2 个汉字，浏览器 Title 改为「Being 声场播客」。
