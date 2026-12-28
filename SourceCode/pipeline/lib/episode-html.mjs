const SAFE_CF_ANALYTICS_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/;

function escapeHtmlAttr(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeHtmlText(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function toAbsoluteUrl(rawUrl, siteBase) {
  const val = String(rawUrl || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  const base = String(siteBase || 'https://podcast.being.net.ai').replace(/\/+$/, '');
  return `${base}${val.startsWith('/') ? '' : '/'}${val}`;
}

function replaceOrInsertTag(html, regex, replacement) {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace(/<\/head>/i, `    ${replacement}\n  </head>`);
}

function buildImagePreloadTags(coverUrl, coverSmUrl) {
  const tags = [];
  if (coverUrl && coverSmUrl) {
    const smType = /\.webp(\?|$)/i.test(coverSmUrl) ? ' type="image/webp"' : '';
    const lgType = /\.webp(\?|$)/i.test(coverUrl) ? ' type="image/webp"' : '';
    tags.push(
      `<link rel="preload" href="${escapeHtmlAttr(coverSmUrl)}" as="image" media="(max-width: 767px)"${smType} fetchpriority="high">`
    );
    tags.push(
      `<link rel="preload" href="${escapeHtmlAttr(coverUrl)}" as="image" media="(min-width: 768px)"${lgType} fetchpriority="high">`
    );
  } else if (coverUrl) {
    const lgType = /\.webp(\?|$)/i.test(coverUrl) ? ' type="image/webp"' : '';
    tags.push(
      `<link rel="preload" href="${escapeHtmlAttr(coverUrl)}" as="image"${lgType} fetchpriority="high">`
    );
  }
  return tags.join('');
}

/**
 * Validate and normalize an optional Cloudflare Web Analytics public beacon token.
 */
export function normalizeCfAnalyticsToken(rawToken) {
  const trimmed = String(rawToken || '').trim();
  if (!trimmed) return '';
  return SAFE_CF_ANALYTICS_TOKEN_RE.test(trimmed) ? trimmed : '';
}

/**
 * Conditionally inject Cloudflare Web Analytics defer beacon before `</body>`.
 * Idempotent: skips if token is empty/invalid or beacon is already present.
 */
export function injectCloudflareAnalytics(html, rawToken) {
  const token = normalizeCfAnalyticsToken(rawToken);
  if (!token) return html;
  if (/static\.cloudflareinsights\.com\/beacon\.min\.js/i.test(html)) {
    return html;
  }
  const beaconCfg = JSON.stringify({ token, spa: true });
  const scriptTag = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${beaconCfg}'></script>`;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `    ${scriptTag}\n  </body>`);
  }
  return `${html}\n${scriptTag}`;
}

/**
 * Render an episode-specific static HTML document cloned from built `dist/index.html`:
 * - Rewrites `<title>`, canonical, description, Open Graph, Twitter Card & schema itemprop tags.
 * - Replaces the homepage latest-episode cover `<link rel="preload" as="image">` with this episode's cover.
 * Designed to live at flat `dist/episode/<slug>.html` so Cloudflare Pages Pretty URLs serves
 * `/episode/<slug>` directly with HTTP 200 and zero 308 trailing-slash redirects.
 */
export function renderEpisodeStaticHtml(baseHtml, { episode, site = {} } = {}) {
  if (!baseHtml || !episode?.slug) return baseHtml;

  const siteBase = String(site.siteUrl || 'https://podcast.being.net.ai').replace(/\/+$/, '');
  const siteTitle = String(site.title || 'Being 的世界').trim();
  const pageUrl = `${siteBase}/episode/${episode.slug}`;
  const pageTitle = `${episode.title} · ${siteTitle}`;
  const pageDesc =
    String(episode.summary || '').trim() ||
    String(episode.themeSong?.signatureLine || '').trim() ||
    String(site.description || '').trim();

  const ogImageUrl = episode.ogImageUrl
    ? toAbsoluteUrl(episode.ogImageUrl, siteBase)
    : `${siteBase}/og-cover.png?v=2`;
  const isJpeg = /\.jpe?g(\?|$)/i.test(ogImageUrl);
  const ogImageType = isJpeg ? 'image/jpeg' : 'image/png';
  const ogImageAlt = `${episode.title} -- ${siteTitle}`;

  let html = String(baseHtml);

  html = replaceOrInsertTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlText(pageTitle)}</title>`);
  html = replaceOrInsertTag(
    html,
    /<link\b[^>]*rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(pageUrl)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtmlAttr(pageDesc)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="article" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escapeHtmlAttr(pageUrl)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(pageDesc)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:image:type["'][^>]*>/i,
    `<meta property="og:image:type" content="${ogImageType}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:image:width["'][^>]*>/i,
    `<meta property="og:image:width" content="1200" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:image:height["'][^>]*>/i,
    `<meta property="og:image:height" content="630" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*property=["']og:image:alt["'][^>]*>/i,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(ogImageAlt)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtmlAttr(pageDesc)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*name=["']twitter:image:alt["'][^>]*>/i,
    `<meta name="twitter:image:alt" content="${escapeHtmlAttr(ogImageAlt)}" />`
  );

  // Schema microdata tags for QQ / WeCom / domestic social crawlers
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*itemprop=["']name["'][^>]*>/i,
    `<meta itemprop="name" content="${escapeHtmlAttr(pageTitle)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*itemprop=["']description["'][^>]*>/i,
    `<meta itemprop="description" content="${escapeHtmlAttr(pageDesc)}" />`
  );
  html = replaceOrInsertTag(
    html,
    /<meta\b[^>]*itemprop=["']image["'][^>]*>/i,
    `<meta itemprop="image" content="${escapeHtmlAttr(ogImageUrl)}" />`
  );

  // Replace homepage cover image preloads with this episode's own cover preloads
  const imagePreloadRe = /<link\b[^>]*rel=["']preload["'][^>]*as=["']image["'][^>]*>\s*/gi;
  const episodePreloads = buildImagePreloadTags(episode.coverUrl, episode.coverSmUrl);
  if (imagePreloadRe.test(html)) {
    let inserted = false;
    html = html.replace(imagePreloadRe, () => {
      if (inserted) return '';
      inserted = true;
      return episodePreloads;
    });
  } else if (episodePreloads) {
    html = html.replace(/<\/head>/i, `    ${episodePreloads}\n  </head>`);
  }

  return html;
}
