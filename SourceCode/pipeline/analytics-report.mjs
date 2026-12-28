import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_DIR, WEB_PUBLIC_DIR, readJson } from './lib/paths.mjs';

const CF_GRAPHQL_ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';

export function parseAnalyticsArgs(argv) {
  const out = {
    days: 7,
    host: '',
    json: false,
    limit: 15,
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

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(formatAnalyticsReport(summary, { limit: args.limit }));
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
