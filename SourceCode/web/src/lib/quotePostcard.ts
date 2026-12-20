import {
  BEING_SIGNATURE_STROKES,
  BEING_SIGNATURE_VIEWBOX,
  YEAR_GLYPH_ADVANCE,
  YEAR_GLYPH_START_X,
  YEAR_GLYPH_STROKES,
} from './artistSignaturePaths';
import {
  DEFAULT_STUDY_PALETTE,
  extractCoverPigmentSwatches,
  type CoverPalette,
  type PigmentSwatch,
  type RgbTuple,
} from './coverPalette';
import { formatEpisodeDate, formatEpisodeShortYear, formatPadNumber } from './media';
import type { EpisodeItem } from '../types/podcast';

export interface QuotePostcardInput {
  quote: string;
  episode: EpisodeItem;
  coverUrl?: string;
  palette?: CoverPalette;
  siteTitle?: string;
  siteDomain?: string;
}

export interface QuotePostcardResult {
  dataUrl: string;
  blob: Blob | null;
  filename: string;
  swatches: PigmentSwatch[];
}

function rgba(c: RgbTuple, a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

function loadImageClean(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    try {
      const resolved = new URL(url, window.location.href);
      if (resolved.origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // 同源相对路径默认免 CORS 额外缓存槽
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wrapEditorialLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];

  const lines: string[] = [];
  let current = '';

  const chars = Array.from(clean);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      // 避免全角闭标点孤零零掉到行首
      if (/[，。！？、；：」』）\.\,\!\?]/.test(ch) && current.length > 1) {
        lines.push(next);
        current = '';
      } else {
        lines.push(current);
        current = ch;
      }
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && current.length > 0) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = `${last.slice(0, Math.max(1, last.length - 1))}…`;
  }

  return lines;
}

function drawVectorBeingSignature(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  targetHeight: number,
  color: string,
  shortYear = ''
): void {
  const scale = targetHeight / BEING_SIGNATURE_VIEWBOX.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const st of BEING_SIGNATURE_STROKES) {
    ctx.lineWidth = 3.4 * (st.weightScale ?? 1);
    ctx.stroke(new Path2D(st.d));
  }

  if (shortYear) {
    let cursor = YEAR_GLYPH_START_X;
    ctx.lineWidth = 3.0;
    for (let i = 0; i < shortYear.length; i += 1) {
      const ch = shortYear[i];
      const paths = YEAR_GLYPH_STROKES[ch];
      if (!paths) continue;
      ctx.save();
      ctx.translate(cursor, 0);
      for (const d of paths) {
        ctx.stroke(new Path2D(d));
      }
      ctx.restore();
      cursor += YEAR_GLYPH_ADVANCE[ch] ?? 19.5;
    }
  }
  ctx.restore();
}

/**
 * 纯前端 Canvas 绘制 `1080×1440` 暗房油画金句画签（无水印、自托管思源宋体 + 真实画作 + 亚麻织纹 + 矢量签名）：
 * 仅在用户主动点击金句轻提示中的「存为画签」时惰性加载执行，零首屏体积负担。
 */
export async function renderQuotePostcard({
  quote,
  episode,
  coverUrl,
  palette = DEFAULT_STUDY_PALETTE,
  siteTitle = 'Being 的世界',
  siteDomain = 'podcast.being.net.ai',
}: QuotePostcardInput): Promise<QuotePostcardResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const [img, swatches] = await Promise.all([
    coverUrl ? loadImageClean(coverUrl) : Promise.resolve(null),
    extractCoverPigmentSwatches(coverUrl, palette),
  ]);

  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法初始化画签画布');
  }

  // 1. 深邃暗房基底 + 当集封面色温柔焦光晕
  ctx.fillStyle = '#0A0B0E';
  ctx.fillRect(0, 0, W, H);

  const primaryGlow = ctx.createRadialGradient(W * 0.5, 420, 40, W * 0.5, 420, 740);
  primaryGlow.addColorStop(0, rgba(palette.primary, 0.24));
  primaryGlow.addColorStop(0.55, rgba(palette.secondary, 0.09));
  primaryGlow.addColorStop(1, 'rgba(10, 11, 14, 0)');
  ctx.fillStyle = primaryGlow;
  ctx.fillRect(0, 0, W, H);

  const cornerWarm = ctx.createRadialGradient(W * 0.88, H * 0.88, 20, W * 0.88, H * 0.88, 520);
  cornerWarm.addColorStop(0, 'rgba(212, 175, 106, 0.08)');
  cornerWarm.addColorStop(1, 'rgba(10, 11, 14, 0)');
  ctx.fillStyle = cornerWarm;
  ctx.fillRect(0, 0, W, H);

  // 2. 极细腻程序化亚麻画布交叉微织纹
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 240, 228, 0.024)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < H; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // 3. 外框测绘边界线与四角 L 取景角标
  const pad = 64;
  ctx.strokeStyle = 'rgba(245, 242, 235, 0.09)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 0.5, pad + 0.5, W - pad * 2 - 1, H - pad * 2 - 1);

  const tick = 18;
  ctx.strokeStyle = 'rgba(212, 175, 106, 0.62)';
  ctx.lineWidth = 1.6;
  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [W - pad, pad, -1, 1],
    [pad, H - pad, 1, -1],
    [W - pad, H - pad, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // 4. 顶栏微铭牌（篇号 + 创作日期）
  const epNum = formatPadNumber(episode.episodeNumber);
  const writtenDate = formatEpisodeDate(episode);
  ctx.fillStyle = 'rgba(245, 242, 235, 0.46)';
  ctx.font = '500 18px "Noto Sans SC", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`BEING'S SMALL WORLD  ·  NO.${epNum}`, pad + 28, pad + 42);
  if (writtenDate) {
    const dateLabel = `写于 ${writtenDate}`;
    const dw = ctx.measureText(dateLabel).width;
    ctx.fillText(dateLabel, W - pad - 28 - dw, pad + 42);
  }

  // 5. 上半区：居中厚涂油画真迹 + 微影 + 画角短年份手写落款
  const artSize = 712;
  const artX = Math.round((W - artSize) / 2);
  const artY = 158;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#121419';
  ctx.fillRect(artX, artY, artSize, artSize);
  ctx.restore();

  if (img && img.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(artX, artY, artSize, artSize);
    ctx.clip();
    const scale = Math.max(artSize / img.naturalWidth, artSize / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(
      img,
      artX + (artSize - drawW) / 2,
      artY + (artSize - drawH) / 2,
      drawW,
      drawH
    );

    // 极轻边缘暗角融合
    const vig = ctx.createRadialGradient(
      W * 0.5,
      artY + artSize * 0.5,
      artSize * 0.34,
      W * 0.5,
      artY + artSize * 0.5,
      artSize * 0.72
    );
    vig.addColorStop(0, 'rgba(10, 11, 14, 0)');
    vig.addColorStop(1, 'rgba(10, 11, 14, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(artX, artY, artSize, artSize);
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(245, 242, 235, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(artX + 0.75, artY + 0.75, artSize - 1.5, artSize - 1.5);

  // 画角短年份矢量手写落款
  const shortYear = formatEpisodeShortYear(episode);
  const sigLeft = episode.coverSignatureCorner === 'bottom-left';
  drawVectorBeingSignature(
    ctx,
    sigLeft ? artX + 24 : artX + artSize - 108,
    artY + artSize - 38,
    22,
    'rgba(244, 239, 227, 0.62)',
    shortYear
  );

  // 6. 中段：油画刮刀收尖笔锋分割线 + 5 抹真实颜料圆点
  const ruleY = artY + artSize + 54;
  const ruleGrad = ctx.createLinearGradient(artX, ruleY, artX + 180, ruleY);
  ruleGrad.addColorStop(0, rgba(palette.primary, 0.88));
  ruleGrad.addColorStop(0.65, 'rgba(212, 175, 106, 0.85)');
  ruleGrad.addColorStop(1, 'rgba(212, 175, 106, 0)');
  ctx.fillStyle = ruleGrad;
  ctx.beginPath();
  ctx.moveTo(artX, ruleY - 2);
  ctx.quadraticCurveTo(artX + 90, ruleY - 3.5, artX + 180, ruleY);
  ctx.quadraticCurveTo(artX + 90, ruleY + 2.6, artX, ruleY + 1.8);
  ctx.closePath();
  ctx.fill();

  swatches.slice(0, 5).forEach((sw, idx) => {
    const sx = artX + artSize - (4 - idx) * 24 - 8;
    ctx.beginPath();
    ctx.arc(sx, ruleY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = sw.hex;
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 242, 235, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // 7. 下半区：思源宋体金句正文（按字数自适应字号，确保舒展优雅不裁切）
  const cleanQuote = quote.trim();
  const quoteFontSize = cleanQuote.length > 56 ? 32 : cleanQuote.length > 34 ? 36 : 40;
  const lineHeight = Math.round(quoteFontSize * 1.72);
  ctx.font = `500 ${quoteFontSize}px "Being Editorial Latin", "Noto Serif SC", "Source Han Serif SC", "Songti SC", serif`;
  ctx.fillStyle = '#F5F2EB';
  ctx.textBaseline = 'top';

  const wrapped = wrapEditorialLines(ctx, `「${cleanQuote}」`, artSize, 5);
  const textStartY = ruleY + 34;
  wrapped.forEach((line, i) => {
    ctx.fillText(line, artX, textStartY + i * lineHeight);
  });

  // 8. 底部铭牌：篇名、矢量手写 Being 签名与站域
  const footerY = H - pad - 54;
  ctx.fillStyle = 'rgba(245, 242, 235, 0.68)';
  ctx.font = '500 22px "Noto Serif SC", "Source Han Serif SC", serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`-- 《${episode.title}》`, artX, footerY - 22);

  ctx.fillStyle = 'rgba(212, 175, 106, 0.68)';
  ctx.font = '400 17px "Noto Sans SC", system-ui, sans-serif';
  ctx.fillText(`${siteTitle}  ·  ${siteDomain}`, artX, footerY + 14);

  drawVectorBeingSignature(ctx, artX + artSize - 98, footerY - 18, 28, 'rgba(245, 242, 235, 0.82)');

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png');
  });

  const safeSlug = episode.slug.replace(/[^a-z0-9-_]/gi, '-');
  return {
    dataUrl,
    blob,
    filename: `being-postcard-${safeSlug}.png`,
    swatches,
  };
}

export async function copyPostcardImageToClipboard(blob: Blob | null): Promise<boolean> {
  if (!blob || typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }
  if (typeof ClipboardItem === 'undefined') return false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
