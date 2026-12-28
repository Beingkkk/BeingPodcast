import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_DIR, ROOT, WEB_PUBLIC_DIR, readJson } from './lib/paths.mjs';

const CF_GRAPHQL_ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';
export const DEFAULT_REPORT_DIR = path.join(ROOT, 'reports', 'analytics');

export function parseAnalyticsArgs(argv) {
  const out = {
    days: 7,
    host: '',
    json: false,
    limit: 15,
    writeHtml: true,
    outDir: DEFAULT_REPORT_DIR,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--days' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n >= 1 && n <= 90) out.days = Math.floor(n);
    } else if (arg === '--host' && argv[i + 1]) {
      out.host = String(argv[++i]).trim().toLowerCase();
    } else if (arg === '--limit' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n >= 1 && n <= 100) out.limit = Math.floor(n);
    } else if (arg === '--out-dir' && argv[i + 1]) {
      out.outDir = path.resolve(argv[++i]);
    } else if (arg === '--no-html') {
      out.writeHtml = false;
    } else if (arg === '--json') {
      out.json = true;
    }
  }
  return out;
}

function loadCfAnalyticsCredentials() {
  const envFile = path.join(os.homedir(), '.env');
  const fileEnv = {};
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const idx = t.indexOf('=');
      if (idx > 0) {
        fileEnv[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
  const accountId =
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    process.env.CFK_ACCOUNT_ID ||
    fileEnv.CFK_ACCOUNT_ID ||
    '';
  const apiToken =
    process.env.CLOUDFLARE_ANALYTICS_TOKEN ||
    process.env.CFK_ANALYTICS_TOKEN ||
    process.env.CLOUDFLARE_API_TOKEN ||
    process.env.CFK_TOKEN ||
    fileEnv.CFK_ANALYTICS_TOKEN ||
    fileEnv.CFK_TOKEN ||
    '';
  return { accountId, apiToken };
}

export function formatAuthHelpMessage(host) {
  return [
    `无法读取 Cloudflare Web Analytics 数据（当前 API Token 缺少 Account Analytics 只读权限）。`,
    ``,
    `请按以下两步完成一次性授权（约 30 秒）：`,
    `1. 前往 Cloudflare Dashboard -> My Profile -> API Tokens；`,
    `2. 编辑现有 CFK_TOKEN（或新建只读令牌写入 ~/.env 的 CFK_ANALYTICS_TOKEN），勾选权限：`,
    `   Account -> Account Analytics -> Read`,
    `3. 确认 Cloudflare Dashboard -> Analytics & Logs -> Web Analytics 已启用站点 ${host} 并在 site.json 填入 cfAnalyticsToken 后重新部署。`,
  ].join('\n');
}

function normalizePath(rawPath) {
  const p = String(rawPath || '/').split('?')[0].split('#')[0].trim();
  if (!p || p === '/index.html') return '/';
  const withoutHtml = p.replace(/\.html$/i, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) {
    return withoutHtml.slice(0, -1);
  }
  return withoutHtml || '/';
}

function formatMetricMs(usValue) {
  if (typeof usValue !== 'number' || !Number.isFinite(usValue) || usValue < 0) return null;
  // Cloudflare RUM Web Vitals durations are returned in microseconds
  return Math.round(usValue / 1000);
}

function formatCls(val) {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return null;
  return Math.round(val * 1000) / 1000;
}

/**
 * Pure aggregator that joins Cloudflare RUM GraphQL rows with local `catalog.json`
 * episode metadata so `/episode/<slug>` paths are reported with episode numbers & Chinese titles.
 */
export function buildAnalyticsSummary({
  host,
  days,
  since,
  until,
  dailyRows = [],
  pathRows = [],
  refererRows = [],
  deviceRows = [],
  vitalsRow = null,
  episodes = [],
}) {
  const episodeBySlug = new Map();
  for (const ep of episodes || []) {
    if (ep?.slug) episodeBySlug.set(ep.slug, ep);
  }

  let totalPageViews = 0;
  let totalVisits = 0;
  const daily = [];
  for (const row of dailyRows || []) {
    const pv = Number(row?.count || 0);
    const visits = Number(row?.sum?.visits || 0);
    const date = String(row?.dimensions?.date || '');
    totalPageViews += pv;
    totalVisits += visits;
    if (date) {
      daily.push({ date, pageViews: pv, visits });
    }
  }
  daily.sort((a, b) => a.date.localeCompare(b.date));

  const pathAgg = new Map();
  for (const row of pathRows || []) {
    const norm = normalizePath(row?.dimensions?.requestPath);
    const pv = Number(row?.count || 0);
    const visits = Number(row?.sum?.visits || 0);
    const prev = pathAgg.get(norm) || { path: norm, pageViews: 0, visits: 0 };
    prev.pageViews += pv;
    prev.visits += visits;
    pathAgg.set(norm, prev);
  }

  const topPages = [];
  const topEpisodes = [];
  for (const item of pathAgg.values()) {
    const epMatch = item.path.match(/^\/episode\/([A-Za-z0-9_-]+)$/);
    if (epMatch) {
      const slug = epMatch[1];
      const ep = episodeBySlug.get(slug);
      const label = ep
        ? `NO.${String(ep.episodeNumber).padStart(2, '0')} ${ep.title}`
        : slug;
      const entry = { ...item, slug, episodeNumber: ep?.episodeNumber ?? null, label };
      topEpisodes.push(entry);
      topPages.push(entry);
    } else {
      const label =
        item.path === '/'
          ? '首页（暗房入口）'
          : item.path === '/worlds'
            ? '全部小世界（展墙）'
            : item.path === '/about'
              ? '关于'
              : item.path;
      topPages.push({ ...item, slug: null, episodeNumber: null, label });
    }
  }
  topPages.sort((a, b) => b.pageViews - a.pageViews);
  topEpisodes.sort((a, b) => b.pageViews - a.pageViews);

  const refAgg = new Map();
  for (const row of refererRows || []) {
    const rawHost = String(row?.dimensions?.refererHost || '').trim().toLowerCase();
    const key = rawHost || '(直接访问 / 微信卡片)';
    const pv = Number(row?.count || 0);
    const visits = Number(row?.sum?.visits || 0);
    const prev = refAgg.get(key) || { referer: key, pageViews: 0, visits: 0 };
    prev.pageViews += pv;
    prev.visits += visits;
    refAgg.set(key, prev);
  }
  const topReferers = Array.from(refAgg.values()).sort((a, b) => b.pageViews - a.pageViews);

  const devAgg = new Map();
  for (const row of deviceRows || []) {
    const dev = String(row?.dimensions?.deviceType || 'unknown').trim() || 'unknown';
    const pv = Number(row?.count || 0);
    devAgg.set(dev, (devAgg.get(dev) || 0) + pv);
  }
  const devTotal = Array.from(devAgg.values()).reduce((s, n) => s + n, 0) || 1;
  const devices = Array.from(devAgg.entries())
    .map(([device, pageViews]) => ({
      device,
      pageViews,
      ratio: Math.round((pageViews / devTotal) * 1000) / 10,
    }))
    .sort((a, b) => b.pageViews - a.pageViews);

  const q = vitalsRow?.quantiles || vitalsRow || null;
  const webVitals = q
    ? {
        lcpP50Ms: formatMetricMs(q.largestContentfulPaintP50),
        lcpP75Ms: formatMetricMs(q.largestContentfulPaintP75),
        inpP50Ms: formatMetricMs(q.interactionToNextPaintP50),
        inpP75Ms: formatMetricMs(q.interactionToNextPaintP75),
        clsP50: formatCls(q.cumulativeLayoutShiftP50),
        clsP75: formatCls(q.cumulativeLayoutShiftP75),
        ttfbP50Ms: formatMetricMs(q.timeToFirstByteP50),
        ttfbP75Ms: formatMetricMs(q.timeToFirstByteP75),
      }
    : null;

  return {
    host,
    days,
    since,
    until,
    totals: {
      pageViews: totalPageViews,
      visits: totalVisits,
    },
    daily,
    topEpisodes,
    topPages,
    topReferers,
    devices,
    webVitals,
  };
}

export function formatAnalyticsReport(summary, { limit = 10 } = {}) {
  const lines = [];
  lines.push(`=== Being 的世界 · 访问与性能简报（${summary.host} · 近 ${summary.days} 天）===`);
  lines.push(`统计区间：${summary.since.slice(0, 10)} ~ ${summary.until.slice(0, 10)} (UTC)`);
  lines.push(
    `总计：${summary.totals.pageViews} 次页面浏览（PV） / 约 ${summary.totals.visits} 次访客会话（Visits）`
  );

  if (summary.totals.pageViews === 0) {
    lines.push('');
    lines.push('当前区间暂无采样数据（若刚开启 Web Analytics，上线后等待 5--15 分钟再查）。');
    return lines.join('\n');
  }

  if (summary.daily.length > 0) {
    lines.push('');
    lines.push('【逐日趋势】');
    for (const d of summary.daily) {
      lines.push(`  ${d.date}  PV ${String(d.pageViews).padStart(5)}  |  Visits ${d.visits}`);
    }
  }

  if (summary.topEpisodes.length > 0) {
    lines.push('');
    lines.push('【单集人气排行】');
    for (const [idx, ep] of summary.topEpisodes.slice(0, limit).entries()) {
      lines.push(`  ${String(idx + 1).padStart(2)}. ${ep.label}  --  PV ${ep.pageViews} / Visits ${ep.visits}`);
    }
  }

  if (summary.topReferers.length > 0) {
    lines.push('');
    lines.push('【主要来源渠道】');
    for (const ref of summary.topReferers.slice(0, 8)) {
      lines.push(`  - ${ref.referer}：PV ${ref.pageViews} / Visits ${ref.visits}`);
    }
  }

  if (summary.devices.length > 0) {
    lines.push('');
    lines.push('【设备分布】');
    lines.push(
      '  ' + summary.devices.map((d) => `${d.device} ${d.ratio}% (${d.pageViews})`).join('  |  ')
    );
  }

  const v = summary.webVitals;
  if (v && (v.lcpP75Ms !== null || v.ttfbP75Ms !== null || v.clsP75 !== null)) {
    lines.push('');
    lines.push('【真实用户性能 Core Web Vitals（P50 / P75）】');
    const parts = [];
    if (v.lcpP75Ms !== null) parts.push(`LCP ${v.lcpP50Ms ?? '-'}ms / ${v.lcpP75Ms}ms`);
    if (v.inpP75Ms !== null) parts.push(`INP ${v.inpP50Ms ?? '-'}ms / ${v.inpP75Ms}ms`);
    if (v.clsP75 !== null) parts.push(`CLS ${v.clsP50 ?? '-'} / ${v.clsP75}`);
    if (v.ttfbP75Ms !== null) parts.push(`TTFB ${v.ttfbP50Ms ?? '-'}ms / ${v.ttfbP75Ms}ms`);
    lines.push(`  ${parts.join('  |  ')}`);
  }

  return lines.join('\n');
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatBeijingDateStamp(nowDate = new Date()) {
  const shifted = new Date(nowDate.getTime() + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return { date: `${y}-${m}-${d}`, dateTime: `${y}-${m}-${d} ${hh}:${mm} (UTC+8)` };
}

export function resolveReportHtmlPath({
  outDir = DEFAULT_REPORT_DIR,
  days = 7,
  nowDate = new Date(),
} = {}) {
  const { date } = formatBeijingDateStamp(nowDate);
  const fileName = days === 7 ? `${date}.html` : `${date}-${days}d.html`;
  return path.join(outDir, fileName);
}

function vitalGrade(metric, value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return { label: '待采样', cls: 'muted' };
  }
  const limits = {
    lcp: [2500, 4000],
    inp: [200, 500],
    cls: [0.1, 0.25],
    ttfb: [800, 1800],
  }[metric];
  if (!limits) return { label: '正常', cls: 'good' };
  if (value <= limits[0]) return { label: '优秀', cls: 'good' };
  if (value <= limits[1]) return { label: '一般', cls: 'warn' };
  return { label: '偏慢', cls: 'bad' };
}

function buildDailyTrendSvg(daily) {
  const W = 920;
  const H = 260;
  const padL = 44;
  const padR = 24;
  const padT = 32;
  const padB = 42;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  if (!daily || daily.length === 0) {
    return `<div class="empty-state">当前区间暂无逐日采样数据</div>`;
  }

  const maxVal = Math.max(4, ...daily.map((d) => Math.max(d.pageViews || 0, d.visits || 0)));
  const yCeil = Math.ceil(maxVal / 4) * 4;
  const n = daily.length;
  const stepX = n > 1 ? chartW / (n - 1) : 0;
  const barW = Math.min(28, Math.max(10, Math.floor((chartW / Math.max(n, 4)) * 0.42)));

  const xAt = (i) => (n === 1 ? padL + chartW / 2 : padL + i * stepX);
  const yAt = (v) => padT + chartH - (Math.max(0, v) / yCeil) * chartH;

  const gridLines = [];
  for (let k = 0; k <= 4; k += 1) {
    const val = Math.round((yCeil * k) / 4);
    const y = yAt(val);
    gridLines.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(242,237,226,0.08)" stroke-dasharray="${k === 0 ? '' : '3 5'}" />`,
      `<text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="rgba(242,237,226,0.42)" font-size="11" font-family="ui-monospace,Consolas,monospace">${val}</text>`
    );
  }

  const pvPoints = daily.map((d, i) => ({ x: xAt(i), y: yAt(d.pageViews), d }));
  const linePath = pvPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    pvPoints.length > 1
      ? `${linePath} L ${pvPoints[pvPoints.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${pvPoints[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : '';

  const bars = daily
    .map((d, i) => {
      const cx = xAt(i);
      const y = yAt(d.visits);
      const h = Math.max(0, padT + chartH - y);
      return `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="3" fill="url(#visit-bar-grad)" />`;
    })
    .join('');

  const labelStep = n > 12 ? Math.ceil(n / 10) : 1;
  const dotsAndLabels = pvPoints
    .map((p, i) => {
      const showX = i % labelStep === 0 || i === n - 1;
      const shortDate = p.d.date.slice(5);
      return [
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#0B0A0C" stroke="#E5C786" stroke-width="2" />`,
        `<text x="${p.x.toFixed(1)}" y="${(p.y - 11).toFixed(1)}" text-anchor="middle" fill="#F6F1E6" font-size="11.5" font-weight="600" font-family="ui-monospace,Consolas,monospace">${p.d.pageViews}</text>`,
        showX
          ? `<text x="${p.x.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="rgba(242,237,226,0.52)" font-size="11" font-family="ui-monospace,Consolas,monospace">${escapeHtml(shortDate)}</text>`
          : '',
      ].join('');
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="trend-svg" role="img" aria-label="逐日浏览与访客趋势图">
    <defs>
      <linearGradient id="pv-area-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="rgba(212,175,106,0.34)" />
        <stop offset="100%" stop-color="rgba(212,175,106,0.01)" />
      </linearGradient>
      <linearGradient id="visit-bar-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="rgba(126,158,194,0.56)" />
        <stop offset="100%" stop-color="rgba(126,158,194,0.14)" />
      </linearGradient>
    </defs>
    ${gridLines.join('')}
    ${bars}
    ${areaPath ? `<path d="${areaPath}" fill="url(#pv-area-grad)" />` : ''}
    ${pvPoints.length > 1 ? `<path d="${linePath}" fill="none" stroke="#E5C786" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />` : ''}
    ${dotsAndLabels}
  </svg>`;
}

function buildDeviceDonutSvg(devices) {
  const total = (devices || []).reduce((s, d) => s + (d.pageViews || 0), 0);
  if (!total) return `<div class="empty-state">暂无设备采样</div>`;
  const colors = ['#D4AF6A', '#7FA0C4', '#9A82B8', '#89A89B'];
  const r = 48;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const rings = devices.map((d, idx) => {
    const seg = (d.pageViews / total) * c;
    const stroke = colors[idx % colors.length];
    const el = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${stroke}" stroke-width="14" stroke-dasharray="${seg.toFixed(2)} ${(c - seg).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 64 64)" />`;
    offset += seg;
    return el;
  });
  const topDev = devices[0];
  return `<div class="donut-wrap">
    <svg viewBox="0 0 128 128" class="donut-svg" role="img" aria-label="设备分布环形图">
      <circle cx="64" cy="64" r="${r}" fill="none" stroke="rgba(242,237,226,0.08)" stroke-width="14" />
      ${rings.join('')}
      <text x="64" y="61" text-anchor="middle" fill="#F6F1E6" font-size="16" font-weight="600" font-family="ui-monospace,Consolas,monospace">${topDev.ratio}%</text>
      <text x="64" y="77" text-anchor="middle" fill="rgba(242,237,226,0.54)" font-size="10.5">${escapeHtml(topDev.device)}</text>
    </svg>
    <div class="donut-legend">
      ${devices
        .map(
          (d, idx) => `<div class="legend-row">
            <span class="legend-dot" style="background:${colors[idx % colors.length]}"></span>
            <span class="legend-name">${escapeHtml(d.device)}</span>
            <span class="legend-val">${d.ratio}% · ${d.pageViews}</span>
          </div>`
        )
        .join('')}
    </div>
  </div>`;
}

/**
 * Render a self-contained darkroom HTML visual analytics dashboard (zero external CDN).
 */
export function renderAnalyticsHtmlReport(summary, { limit = 12, nowDate = new Date() } = {}) {
  const generated = formatBeijingDateStamp(nowDate);
  const peakDay =
    summary.daily && summary.daily.length > 0
      ? summary.daily.reduce((best, cur) => (cur.pageViews > best.pageViews ? cur : best), summary.daily[0])
      : null;
  const mobileItem = (summary.devices || []).find((d) => /mobile|phone/i.test(d.device));
  const mobileRatio = mobileItem ? `${mobileItem.ratio}%` : '0%';

  const maxEpPv = Math.max(1, ...(summary.topEpisodes || []).map((e) => e.pageViews || 0));
  const episodeRowsHtml =
    summary.topEpisodes && summary.topEpisodes.length > 0
      ? summary.topEpisodes
          .slice(0, limit)
          .map((ep, idx) => {
            const pct = Math.max(4, Math.round((ep.pageViews / maxEpPv) * 100));
            const numBadge =
              ep.episodeNumber != null ? `NO.${String(ep.episodeNumber).padStart(2, '0')}` : `#${idx + 1}`;
            const titleOnly = ep.label.replace(/^NO\.\d+\s+/, '');
            return `<div class="rank-row">
              <div class="rank-head">
                <span class="rank-badge">${escapeHtml(numBadge)}</span>
                <span class="rank-title">${escapeHtml(titleOnly)}</span>
                <span class="rank-metric">${ep.pageViews} PV <span class="muted">/ ${ep.visits} Visits</span></span>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            </div>`;
          })
          .join('')
      : `<div class="empty-state">当前区间暂无单集访问记录</div>`;

  const maxRefPv = Math.max(1, ...(summary.topReferers || []).map((r) => r.pageViews || 0));
  const refererRowsHtml =
    summary.topReferers && summary.topReferers.length > 0
      ? summary.topReferers
          .slice(0, 6)
          .map((ref) => {
            const pct = Math.max(5, Math.round((ref.pageViews / maxRefPv) * 100));
            return `<div class="ref-row">
              <div class="ref-head">
                <span class="ref-name">${escapeHtml(ref.referer)}</span>
                <span class="ref-val">${ref.pageViews} PV / ${ref.visits}</span>
              </div>
              <div class="bar-track thin"><div class="bar-fill cool" style="width:${pct}%"></div></div>
            </div>`;
          })
          .join('')
      : `<div class="empty-state">暂无来源数据</div>`;

  const v = summary.webVitals || {};
  const vitalCards = [
    {
      key: 'lcp',
      name: 'LCP 最大内容绘制',
      p50: v.lcpP50Ms != null ? `${v.lcpP50Ms} ms` : '-',
      p75: v.lcpP75Ms != null ? `${v.lcpP75Ms} ms` : '-',
      raw: v.lcpP75Ms,
      target: '目标 <= 2500 ms',
    },
    {
      key: 'inp',
      name: 'INP 交互响应延迟',
      p50: v.inpP50Ms != null ? `${v.inpP50Ms} ms` : '-',
      p75: v.inpP75Ms != null ? `${v.inpP75Ms} ms` : '-',
      raw: v.inpP75Ms,
      target: '目标 <= 200 ms',
    },
    {
      key: 'cls',
      name: 'CLS 视觉布局偏移',
      p50: v.clsP50 != null ? String(v.clsP50) : '-',
      p75: v.clsP75 != null ? String(v.clsP75) : '-',
      raw: v.clsP75,
      target: '目标 <= 0.10',
    },
    {
      key: 'ttfb',
      name: 'TTFB 首字节耗时',
      p50: v.ttfbP50Ms != null ? `${v.ttfbP50Ms} ms` : '-',
      p75: v.ttfbP75Ms != null ? `${v.ttfbP75Ms} ms` : '-',
      raw: v.ttfbP75Ms,
      target: '目标 <= 800 ms',
    },
  ]
    .map((item) => {
      const g = vitalGrade(item.key, item.raw);
      return `<div class="vital-card">
        <div class="vital-top">
          <span class="vital-name">${escapeHtml(item.name)}</span>
          <span class="pill ${g.cls}">${g.label}</span>
        </div>
        <div class="vital-nums">
          <div><span class="vital-sub">P50</span><strong>${escapeHtml(item.p50)}</strong></div>
          <div><span class="vital-sub">P75</span><strong>${escapeHtml(item.p75)}</strong></div>
        </div>
        <div class="vital-target">${escapeHtml(item.target)}</div>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Being 的世界 · 数据简报 (${escapeHtml(generated.date)})</title>
<style>
  :root {
    --bg: #0B0A0C;
    --card: rgba(20, 19, 24, 0.86);
    --line: rgba(242, 237, 226, 0.09);
    --ink: #F2EDE2;
    --ink-soft: rgba(242, 237, 226, 0.62);
    --ink-dim: rgba(242, 237, 226, 0.42);
    --gold: #D4AF6A;
    --gold-soft: rgba(212, 175, 106, 0.16);
    --cool: #7FA0C4;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    background:
      radial-gradient(62% 48% at 10% 0%, rgba(212, 175, 106, 0.11) 0%, transparent 62%),
      radial-gradient(56% 48% at 92% 96%, rgba(102, 134, 172, 0.12) 0%, transparent 64%),
      var(--bg);
    color: var(--ink);
    font-family: "Noto Serif SC", "PingFang SC", "Microsoft YaHei", Georgia, serif;
    -webkit-font-smoothing: antialiased;
    padding: 36px 24px 56px;
  }
  .wrap { max-width: 1040px; margin: 0 auto; }
  header {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px;
    padding-bottom: 22px; border-bottom: 1px solid var(--line);
  }
  .eyebrow {
    font-family: ui-monospace, Consolas, Menlo, monospace;
    font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--gold);
  }
  h1 { margin-top: 8px; font-size: 28px; font-weight: 500; letter-spacing: 0.03em; color: #FAF6EC; }
  .meta-right {
    text-align: right; font-family: ui-monospace, Consolas, Menlo, monospace;
    font-size: 12px; line-height: 1.7; color: var(--ink-soft);
  }
  .kpi-grid {
    margin-top: 24px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px;
  }
  .card {
    background: var(--card); border: 1px solid var(--line); border-radius: 14px;
    padding: 20px 22px; box-shadow: 0 18px 46px -24px rgba(0, 0, 0, 0.85);
  }
  .kpi-label { font-size: 12px; color: var(--ink-soft); letter-spacing: 0.04em; }
  .kpi-val {
    margin-top: 10px; font-family: ui-monospace, Consolas, Menlo, monospace;
    font-size: 30px; font-weight: 600; color: #FAF6EC; letter-spacing: -0.01em;
  }
  .kpi-sub { margin-top: 6px; font-size: 11.5px; color: var(--ink-dim); font-family: ui-monospace, Consolas, Menlo, monospace; }
  .section { margin-top: 18px; }
  .section-head {
    display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px;
  }
  .section-title { font-size: 15px; font-weight: 500; letter-spacing: 0.04em; color: #F6F1E6; }
  .legend-inline { display: flex; gap: 16px; font-size: 11.5px; color: var(--ink-soft); }
  .legend-inline span { display: inline-flex; align-items: center; gap: 6px; }
  .dot-gold, .dot-cool { width: 9px; height: 9px; border-radius: 999px; display: inline-block; }
  .dot-gold { background: #E5C786; }
  .dot-cool { background: var(--cool); }
  .trend-svg { width: 100%; height: auto; display: block; }
  .two-col { margin-top: 18px; display: grid; grid-template-columns: 1.38fr 1fr; gap: 18px; }
  .rank-row { margin-bottom: 14px; }
  .rank-row:last-child { margin-bottom: 0; }
  .rank-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; }
  .rank-badge {
    font-family: ui-monospace, Consolas, Menlo, monospace; font-size: 10.5px; letter-spacing: 0.1em;
    color: var(--gold); background: var(--gold-soft); border: 1px solid rgba(212,175,106,0.28);
    border-radius: 999px; padding: 1px 8px; flex-shrink: 0;
  }
  .rank-title { font-size: 13.5px; color: var(--ink); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rank-metric { font-family: ui-monospace, Consolas, Menlo, monospace; font-size: 12px; color: #F6F1E6; flex-shrink: 0; }
  .rank-metric .muted { color: var(--ink-dim); }
  .bar-track { height: 6px; border-radius: 999px; background: rgba(242,237,226,0.07); overflow: hidden; }
  .bar-track.thin { height: 5px; }
  .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, rgba(178,138,92,0.8), #E5C786); }
  .bar-fill.cool { background: linear-gradient(90deg, rgba(96,128,168,0.65), #8EB2DA); }
  .donut-wrap { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; padding-bottom: 18px; border-bottom: 1px solid var(--line); }
  .donut-svg { width: 118px; height: 118px; flex-shrink: 0; }
  .donut-legend { flex: 1; display: flex; flex-direction: column; gap: 8px; }
  .legend-row { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
  .legend-dot { width: 8px; height: 8px; border-radius: 999px; flex-shrink: 0; }
  .legend-name { flex: 1; color: var(--ink-soft); }
  .legend-val { font-family: ui-monospace, Consolas, Menlo, monospace; font-size: 12px; color: var(--ink); }
  .ref-row { margin-bottom: 11px; }
  .ref-row:last-child { margin-bottom: 0; }
  .ref-head { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; margin-bottom: 5px; }
  .ref-name { color: var(--ink-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ref-val { font-family: ui-monospace, Consolas, Menlo, monospace; color: var(--ink); flex-shrink: 0; }
  .vitals-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  .vital-card { background: rgba(242,237,226,0.025); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; }
  .vital-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .vital-name { font-size: 12px; color: var(--ink-soft); }
  .pill { font-size: 10.5px; padding: 2px 8px; border-radius: 999px; font-weight: 500; }
  .pill.good { background: rgba(94, 196, 140, 0.16); color: #8CE2B0; }
  .pill.warn { background: rgba(226, 180, 92, 0.18); color: #F0CB80; }
  .pill.bad { background: rgba(224, 108, 108, 0.18); color: #F2A0A0; }
  .pill.muted { background: rgba(242, 237, 226, 0.08); color: var(--ink-dim); }
  .vital-nums { margin-top: 12px; display: flex; justify-content: space-between; gap: 8px; font-family: ui-monospace, Consolas, Menlo, monospace; }
  .vital-nums div { display: flex; flex-direction: column; gap: 2px; }
  .vital-sub { font-size: 10px; color: var(--ink-dim); letter-spacing: 0.1em; }
  .vital-nums strong { font-size: 16px; color: #FAF6EC; font-weight: 600; }
  .vital-target { margin-top: 10px; font-size: 11px; color: var(--ink-dim); font-family: ui-monospace, Consolas, Menlo, monospace; }
  .empty-state { padding: 26px 0; text-align: center; color: var(--ink-dim); font-size: 13px; }
  footer {
    margin-top: 24px; padding-top: 14px; border-top: 1px solid var(--line);
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    font-size: 11.5px; color: var(--ink-dim); font-family: ui-monospace, Consolas, Menlo, monospace;
  }
  @media (max-width: 860px) {
    .kpi-grid, .vitals-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .two-col { grid-template-columns: 1fr; }
    .meta-right { text-align: left; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="eyebrow">BEING'S SMALL WORLD · ANALYTICS BRIEF</div>
        <h1>Being 的世界 · 访问与性能看板</h1>
      </div>
      <div class="meta-right">
        <div>${escapeHtml(summary.host)} · 近 ${summary.days} 天</div>
        <div>区间 ${escapeHtml(summary.since.slice(0, 10))} ~ ${escapeHtml(summary.until.slice(0, 10))} (UTC)</div>
        <div>生成于 ${escapeHtml(generated.dateTime)}</div>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="card">
        <div class="kpi-label">页面总浏览（PV）</div>
        <div class="kpi-val">${summary.totals.pageViews}</div>
        <div class="kpi-sub">近 ${summary.days} 天有效非爬虫采样</div>
      </div>
      <div class="card">
        <div class="kpi-label">估算访客会话（Visits）</div>
        <div class="kpi-val">${summary.totals.visits}</div>
        <div class="kpi-sub">零 Cookie Referrer 会话口径</div>
      </div>
      <div class="card">
        <div class="kpi-label">单日访问峰值</div>
        <div class="kpi-val">${peakDay ? peakDay.pageViews : 0}</div>
        <div class="kpi-sub">${peakDay ? `${escapeHtml(peakDay.date)} · ${peakDay.visits} Visits` : '暂无峰值数据'}</div>
      </div>
      <div class="card">
        <div class="kpi-label">移动端占比</div>
        <div class="kpi-val">${escapeHtml(mobileRatio)}</div>
        <div class="kpi-sub">${mobileItem ? `${mobileItem.pageViews} PV 来自移动设备` : '桌面端为主'}</div>
      </div>
    </section>

    <section class="card section">
      <div class="section-head">
        <div class="section-title">逐日访问趋势</div>
        <div class="legend-inline">
          <span><i class="dot-gold"></i>页面浏览（PV）</span>
          <span><i class="dot-cool"></i>访客会话（Visits）</span>
        </div>
      </div>
      ${buildDailyTrendSvg(summary.daily)}
    </section>

    <section class="two-col">
      <div class="card">
        <div class="section-head">
          <div class="section-title">单集人气排行</div>
        </div>
        ${episodeRowsHtml}
      </div>

      <div class="card">
        <div class="section-head">
          <div class="section-title">设备与来源渠道</div>
        </div>
        ${buildDeviceDonutSvg(summary.devices)}
        ${refererRowsHtml}
      </div>
    </section>

    <section class="card section">
      <div class="section-head">
        <div class="section-title">真实用户加载与交互性能（Core Web Vitals）</div>
      </div>
      <div class="vitals-grid">${vitalCards}</div>
    </section>

    <footer>
      <span>BeingPodcast Local Report · 仅本地查看，不入 Git</span>
      <span>Data Source: Cloudflare Web Analytics GraphQL API</span>
    </footer>
  </div>
</body>
</html>
`;
}

async function queryCloudflareGraphql(apiToken, query, variables) {
  const res = await fetch(CF_GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

function isAuthzError(result) {
  if (result.status === 401 || result.status === 403) return true;
  const errs = result.data?.errors || [];
  return errs.some(
    (e) =>
      e?.extensions?.code === 'authz' ||
      /not authorized|authentication error|unauthorized/i.test(String(e?.message || ''))
  );
}

const PAGELOAD_QUERY = `
query BeingPodcastRumOverview($accountTag: string!, $host: string!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      daily: rumPageloadEventsAdaptiveGroups(
        limit: 90
        filter: { requestHost: $host, datetime_geq: $since, datetime_leq: $until, bot: 0 }
        orderBy: [date_ASC]
      ) {
        count
        sum { visits }
        dimensions { date }
      }
      paths: rumPageloadEventsAdaptiveGroups(
        limit: 100
        filter: { requestHost: $host, datetime_geq: $since, datetime_leq: $until, bot: 0 }
        orderBy: [count_DESC]
      ) {
        count
        sum { visits }
        dimensions { requestPath }
      }
      referers: rumPageloadEventsAdaptiveGroups(
        limit: 30
        filter: { requestHost: $host, datetime_geq: $since, datetime_leq: $until, bot: 0 }
        orderBy: [count_DESC]
      ) {
        count
        sum { visits }
        dimensions { refererHost }
      }
      devices: rumPageloadEventsAdaptiveGroups(
        limit: 10
        filter: { requestHost: $host, datetime_geq: $since, datetime_leq: $until, bot: 0 }
        orderBy: [count_DESC]
      ) {
        count
        dimensions { deviceType }
      }
    }
  }
}
`;

const WEBVITALS_QUERY = `
query BeingPodcastWebVitals($accountTag: string!, $host: string!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      vitals: rumWebVitalsEventsAdaptiveGroups(
        limit: 1
        filter: { requestHost: $host, datetime_geq: $since, datetime_leq: $until, bot: 0 }
      ) {
        quantiles {
          largestContentfulPaintP50
          largestContentfulPaintP75
          interactionToNextPaintP50
          interactionToNextPaintP75
          cumulativeLayoutShiftP50
          cumulativeLayoutShiftP75
          timeToFirstByteP50
          timeToFirstByteP75
        }
      }
    }
  }
}
`;

async function main() {
  const args = parseAnalyticsArgs(process.argv.slice(2));
  const site = readJson(path.join(CONFIG_DIR, 'site.json'));
  const host = args.host || String(site.cfDomain || 'podcast.being.net.ai').toLowerCase();
  const { accountId, apiToken } = loadCfAnalyticsCredentials();

  if (!accountId || !apiToken) {
    console.error('缺少 Cloudflare 凭证：请在环境变量或 ~/.env 中配置 CFK_ACCOUNT_ID 与 CFK_TOKEN / CFK_ANALYTICS_TOKEN');
    process.exitCode = 1;
    return;
  }

  const untilDate = new Date();
  const sinceDate = new Date(untilDate.getTime() - args.days * 24 * 3600 * 1000);
  const since = sinceDate.toISOString();
  const until = untilDate.toISOString();
  const vars = { accountTag: accountId, host, since, until };

  const pageRes = await queryCloudflareGraphql(apiToken, PAGELOAD_QUERY, vars);
  if (isAuthzError(pageRes)) {
    console.error(formatAuthHelpMessage(host));
    process.exitCode = 2;
    return;
  }
  if (!pageRes.ok || (pageRes.data?.errors && pageRes.data.errors.length > 0)) {
    const msg = (pageRes.data?.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${pageRes.status}`;
    console.error(`查询 Cloudflare Web Analytics 失败：${msg}`);
    process.exitCode = 1;
    return;
  }

  let vitalsRow = null;
  try {
    const vitalsRes = await queryCloudflareGraphql(apiToken, WEBVITALS_QUERY, vars);
    if (vitalsRes.ok && !(vitalsRes.data?.errors?.length)) {
      vitalsRow = vitalsRes.data?.data?.viewer?.accounts?.[0]?.vitals?.[0] || null;
    }
  } catch {
    // Web Vitals failure is non-fatal when pageload metrics succeed
  }

  const catalogPath = path.join(WEB_PUBLIC_DIR, 'data', 'catalog.json');
  const episodes = fs.existsSync(catalogPath) ? readJson(catalogPath)?.episodes || [] : [];
  const accountData = pageRes.data?.data?.viewer?.accounts?.[0] || {};
  const summary = buildAnalyticsSummary({
    host,
    days: args.days,
    since,
    until,
    dailyRows: accountData.daily || [],
    pathRows: accountData.paths || [],
    refererRows: accountData.referers || [],
    deviceRows: accountData.devices || [],
    vitalsRow,
    episodes,
  });

  let htmlReportPath = '';
  if (args.writeHtml) {
    htmlReportPath = resolveReportHtmlPath({ outDir: args.outDir, days: args.days });
    fs.mkdirSync(path.dirname(htmlReportPath), { recursive: true });
    fs.writeFileSync(
      htmlReportPath,
      renderAnalyticsHtmlReport(summary, { limit: args.limit }),
      'utf8'
    );
  }

  if (args.json) {
    console.log(JSON.stringify({ ...summary, ...(htmlReportPath ? { htmlReportPath } : {}) }, null, 2));
  } else {
    console.log(formatAnalyticsReport(summary, { limit: args.limit }));
    if (htmlReportPath) {
      console.log('');
      console.log(`已生成本地可视化报表：${htmlReportPath}`);
    }
  }
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main().catch((err) => {
    console.error(err?.message || err);
    process.exit(1);
  });
}
