// BeingSmallWorldEP07 Vertical · 官网原生 9:16 手机暗房实拍录制脚本（精确 1080x1920 @ 30fps）
// 策略：方案 A 升级版（540x960 @ 2.0x = 精确 1080x1920，双侧严格 84px = 168px 物理暗房安全护栏 + Playwright page.route 内存直出，100% 离线零延迟）：
//   - 视口 540x960 @ 2.0x = 精确 1080x1920（整数 2x Retina 锐利渲染，内栏 372 CSS px 1:1 还原真实手机排版比例）；
//   - 左右对称 84 CSS px（168 物理像素，x = 168..912），在 19.5:9 / 20:9 全面屏视频号满屏 cover 裁切下双侧仍留 33--50px 可见留白；
//   - 顶栏实底下沉 112px、底栏上抬 216px、熄灯画框+伸出黑胶封顶 288px（伸出黑胶右沿 <= 885px 零裁边）；
//   - 提前点开「熄灯听画」并等待全部图片 decode 入内存缓存，杜绝渐进解码黑块；
//   - 产出两段无缝衔接的高清帧序列：
//     1) clip01_v_reading (13.4s / 402f): 手机阅读页 S05-P03-01 翡翠金笔刷逐字扫亮「想到未来总有一代人……更多的，还是一份安静的好奇。」（上方淡呈 S05-P02 语境）
//     2) clip02_v_vinyl_lightsout (22.6s / 678f): 手机顶部封面黑胶点落针旋转（168.64s Final Chorus 起针）-> 点顶栏「熄灯听画」（180.00s -39.5dB 谷底）进入纯黑剧场同步歌词
//   - 自动使用 DOM Range 精确测量尾字「好奇。」、顶栏底线、封面/黑胶/熄灯油画的 1080x1920 坐标并写入 manifest-vertical.json。
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const WEB_DIST_DIR = path.resolve(VIDEO_ROOT, "../web/dist");
const require = createRequire(path.resolve(VIDEO_ROOT, "../web/package.json"));
const { chromium } = require("@playwright/test");

const SITE_ORIGIN = "https://podcast.being.net.ai";
const EP07_PATH = "/episode/ep-07-standing-on-the-shore";
const BROWSER_EXE = path.join(
  VIDEO_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const OUT_BASE = path.join(VIDEO_ROOT, "public/being-small-world-ep07/clips-v1080");

const VIEWPORT = { width: 540, height: 960 };
const DPR = 2.0;
const TARGET_W = Math.round(VIEWPORT.width * DPR); // 1080
const TARGET_H = Math.round(VIEWPORT.height * DPR); // 1920
const OUT_FPS = 30;
const JPEG_QUALITY = 95;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".mp4": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
};

function fulfillFromDist(route, rootDir) {
  const url = new URL(route.request().url());
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  let filePath = path.join(rootDir, rel);
  if (!filePath.startsWith(rootDir)) {
    return route.fulfill({ status: 403, body: "Forbidden" });
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (path.extname(rel)) {
      return route.fulfill({ status: 404, body: "Not Found" });
    }
    filePath = path.join(rootDir, "index.html");
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const ext = path.extname(filePath).toLowerCase();
  const ct = MIME_MAP[ext] || "application/octet-stream";
  const rangeHdr = route.request().headers()["range"];
  if (rangeHdr) {
    const m = /bytes=(\d+)-(\d*)/.exec(rangeHdr);
    const start = m ? parseInt(m[1], 10) : 0;
    const end = m && m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
    const len = Math.max(0, end - start + 1);
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, start);
    fs.closeSync(fd);
    return route.fulfill({
      status: 206,
      headers: {
        "Content-Type": ct,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(len),
        "Access-Control-Allow-Origin": "*",
      },
      body: buf,
    });
  }
  const buf = fs.readFileSync(filePath);
  return route.fulfill({
    status: 200,
    headers: {
      "Content-Type": ct,
      "Accept-Ranges": "bytes",
      "Content-Length": String(total),
      "Access-Control-Allow-Origin": "*",
    },
    body: buf,
  });
}

function parseJpegSize(buf) {
  let i = 2;
  while (i + 8 < buf.length) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

const INIT_SCRIPT = () => {
  const audios = [];
  window.__ep07Audios = audios;

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!audios.includes(this)) audios.push(this);
    return origPlay.apply(this, args);
  };

  window.__ep07InjectVerticalSafeCss = () => {
    if (document.getElementById("__ep07_vertical_safe_css")) return;
    const style = document.createElement("style");
    style.id = "__ep07_vertical_safe_css";
    style.textContent = `
      ::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
      html, body { scrollbar-width: none !important; background-color: #0B0A0C !important; }

      /* 顶栏实底防透字、下沉 56px（112px 物理），左右严格收进 84px（168px 物理）安全栏 */
      header {
        padding-top: 56px !important;
        background-color: #0B0A0C !important;
      }
      header > div {
        padding-left: 84px !important;
        padding-right: 84px !important;
      }
      header a[href="/worlds"] span {
        display: none !important;
      }
      header a[href="/worlds"] {
        padding-left: 9px !important;
        padding-right: 9px !important;
      }

      /* 阅读态隐藏文末上下篇导航 footer，彻底消除悬浮条背后残留卡片 */
      body[data-reading-clean="1"] [data-testid="spread-right-page"] footer {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* 阅读区与顶部主列：双侧严格 84px（168px 物理）对称安全留白，内栏 372 CSS px */
      [data-testid="spread-right-page"] {
        padding-top: 26px !important;
        padding-left: 84px !important;
        padding-right: 84px !important;
        padding-bottom: 180px !important;
      }

      /* 阅读正文轻调至 18.5px（37px 物理），19.5:9 手机满屏实观 ~17.2pt 齐平原生阅读 */
      [data-testid="spread-right-page"] article {
        font-size: 18.5px !important;
        line-height: 2.04 !important;
      }

      /* 顶部封面态彻底隐去悬浮条防遮挡简介与首句歌词幕 */
      body[data-hide-mini-dock="1"] [data-testid="mobile-mini-player"],
      body[data-hide-mini-dock="1"] div.fixed.inset-x-0.bottom-0,
      body[data-hide-mini-dock="1"] div.fixed.bottom-0.left-0.right-0 {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* 手机端底部悬浮播放条：对齐 84px（168px 物理）安全栏，上抬 108px（216px 物理）避开视频号底栏 */
      [data-testid="mobile-mini-player"],
      div.fixed.inset-x-0.bottom-0,
      div.fixed.bottom-0.left-0.right-0 {
        bottom: 108px !important;
        left: 84px !important;
        right: 84px !important;
        width: auto !important;
        border-radius: 14px !important;
        border: 1px solid rgba(114, 206, 200, 0.20) !important;
        background: rgba(14, 13, 17, 0.94) !important;
        box-shadow: 0 12px 32px rgba(4, 5, 10, 0.78) !important;
      }

      /* 熄灯听画全屏剧场：四周严格收进手机安全区（上 64px / 下 112px / 左右 84px） */
      [data-testid="darkroom-immersion-overlay"] {
        padding-top: 64px !important;
        padding-bottom: 112px !important;
        padding-left: 84px !important;
        padding-right: 84px !important;
      }

      /* 熄灯听画中央油画+伸出黑胶锁定 288px（576px 物理），伸出黑胶右沿稳落安全区内零裁切 */
      [data-testid="darkroom-immersion-overlay"] > div.my-auto > div:first-child {
        width: 288px !important;
        max-width: 288px !important;
      }
    `;
    document.head.appendChild(style);
  };

  window.__ep07CursorReady = () => {
    if (document.getElementById("__ep07_cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      * { cursor: none !important; }
      #__ep07_cursor {
        position: fixed;
        left: -120px;
        top: -120px;
        width: 26px;
        height: 26px;
        pointer-events: none;
        z-index: 2147483647;
        opacity: 0;
        transform-origin: 4px 3px;
        transition: opacity 0.22s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
        filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.68)) drop-shadow(0 0 7px rgba(244, 214, 172, 0.32));
      }
      #__ep07_cursor.v8-visible { opacity: 1; }
      #__ep07_cursor.v8-down { transform: scale(0.82) rotate(-5deg); }
      .__ep07_aura {
        position: fixed;
        width: 42px;
        height: 42px;
        margin-left: -21px;
        margin-top: -21px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(114, 206, 200, 0.28) 0%, rgba(244, 186, 146, 0.10) 54%, transparent 76%);
        pointer-events: none;
        z-index: 2147483644;
        opacity: 0;
        transition: opacity 0.22s ease;
      }
      .__ep07_aura.v8-visible { opacity: 1; }
      .__ep07_rip {
        position: fixed;
        width: 22px;
        height: 22px;
        margin-left: -11px;
        margin-top: -11px;
        border-radius: 50%;
        border: 1.5px solid rgba(114, 206, 200, 0.92);
        box-shadow: 0 0 14px rgba(244, 186, 146, 0.44);
        pointer-events: none;
        z-index: 2147483645;
        animation: __ep07_rip_fx 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes __ep07_rip_fx {
        0% { transform: scale(0.55); opacity: 0.95; }
        100% { transform: scale(3.0); opacity: 0; }
      }
    `;
    document.head.appendChild(style);

    const aura = document.createElement("div");
    aura.id = "__ep07_aura";
    aura.className = "__ep07_aura";
    document.body.appendChild(aura);

    const el = document.createElement("div");
    el.id = "__ep07_cursor";
    el.innerHTML = `
      <svg viewBox="0 0 32 32" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6.2 3.8 L24.6 16.4 L16.2 18.2 L12.0 26.2 Z" fill="#F5F2EB" stroke="#0B0A0C" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M7.8 6.4 L21.4 15.8 L15.2 17.1 L12.2 22.8 Z" fill="rgba(114, 206, 200, 0.32)" />
      </svg>
    `;
    document.body.appendChild(el);
  };

  window.__ep07CursorPos = (x, y, visible = true, tiltDeg = 0) => {
    window.__ep07CursorReady();
    const el = document.getElementById("__ep07_cursor");
    const aura = document.getElementById("__ep07_aura");
    if (el) {
      el.style.left = `${x - 4}px`;
      el.style.top = `${y - 2}px`;
      el.classList.toggle("v8-visible", Boolean(visible));
      if (!el.classList.contains("v8-down")) {
        el.style.transform = `rotate(${tiltDeg.toFixed(1)}deg)`;
      }
    }
    if (aura) {
      aura.style.left = `${x}px`;
      aura.style.top = `${y}px`;
      aura.classList.toggle("v8-visible", Boolean(visible));
    }
  };

  window.__ep07CursorClickFx = (x, y) => {
    window.__ep07CursorReady();
    const el = document.getElementById("__ep07_cursor");
    if (el) {
      el.style.transform = "";
      el.classList.add("v8-down");
      setTimeout(() => el.classList.remove("v8-down"), 140);
    }
    const r = document.createElement("div");
    r.className = "__ep07_rip";
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 660);
  };
};

let curX = 270;
let curY = 480;

async function showCursorAt(page, x, y) {
  curX = x;
  curY = y;
  await page.mouse.move(x, y);
  await page.evaluate(([px, py]) => window.__ep07CursorPos(px, py, true, 0), [x, y]);
}

async function hideCursor(page) {
  await page.evaluate(() => window.__ep07CursorPos(-120, -120, false, 0));
}

async function glideTo(page, tx, ty, durMs = 420, arcOffset = 18) {
  const sx = curX;
  const sy = curY;
  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (sx + tx) / 2 - (dy / len) * arcOffset;
  const cy = (sy + ty) / 2 + (dx / len) * arcOffset;
  const t0 = performance.now();
  const tEnd = t0 + Math.max(32, durMs);
  while (true) {
    const now = performance.now();
    const u = Math.min(1, (now - t0) / Math.max(1, durMs));
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const inv = 1 - ease;
    const nx = inv * inv * sx + 2 * inv * ease * cx + ease * ease * tx;
    const ny = inv * inv * sy + 2 * inv * ease * cy + ease * ease * ty;
    const vx = nx - curX;
    const tilt = Math.max(-7, Math.min(7, vx * 0.25)) * (1 - Math.abs(u - 0.5) * 1.6);
    curX = nx;
    curY = ny;
    await page.mouse.move(nx, ny);
    await page.evaluate(([px, py, t]) => window.__ep07CursorPos(px, py, true, t), [nx, ny, tilt]);
    if (u >= 1 || now >= tEnd) break;
    const rem = tEnd - performance.now();
    if (rem > 14) await sleep(Math.min(14, rem - 2));
  }
  curX = tx;
  curY = ty;
  await page.mouse.move(tx, ty);
  await page.evaluate(([px, py]) => window.__ep07CursorPos(px, py, true, 0), [tx, ty]);
}

async function seekActiveAudio(page, targetSec, onlySrcSubstr = null, playIfPaused = true) {
  return await page.evaluate(
    ([sec, sub, shouldPlay]) => {
      const list = [
        ...Array.from(document.querySelectorAll("audio")),
        ...(window.__ep07Audios || []),
      ];
      const uniq = Array.from(new Set(list));
      let count = 0;
      for (const a of uniq) {
        if (sub && !(a.currentSrc || a.src || "").includes(sub)) continue;
        try {
          a.currentTime = sec;
          a.dispatchEvent(new Event("timeupdate"));
          if (shouldPlay && a.paused) a.play().catch(() => {});
          if (!shouldPlay && !a.paused) a.pause();
          count++;
        } catch {}
      }
      return {
        count,
        srcs: uniq.map((a) => ({
          src: (a.currentSrc || a.src || "").slice(-38),
          t: Number(a.currentTime.toFixed(2)),
          paused: a.paused,
          rs: a.readyState,
        })),
      };
    },
    [targetSec, onlySrcSubstr, playIfPaused],
  );
}

async function waitForAudioAdvancing(page, minSec, onlySrcSubstr = null, timeoutMs = 15000) {
  const t0 = performance.now();
  let firstT = null;
  while (performance.now() - t0 < timeoutMs) {
    const info = await page.evaluate((sub) => {
      const list = [
        ...Array.from(document.querySelectorAll("audio")),
        ...(window.__ep07Audios || []),
      ];
      const uniq = Array.from(new Set(list));
      let best = { t: -1, rs: 0, paused: true };
      for (const a of uniq) {
        if (sub && !(a.currentSrc || a.src || "").includes(sub)) continue;
        if (!a.paused && a.currentTime >= best.t) {
          best = { t: a.currentTime, rs: a.readyState, paused: a.paused };
        }
      }
      return best;
    }, onlySrcSubstr);
    if (!info.paused && info.rs >= 3 && info.t >= minSec) {
      if (firstT === null) firstT = info.t;
      else if (info.t - firstT >= 0.25) return info.t;
    }
    await sleep(100);
  }
  return -1;
}

async function recordClip(cdp, clipDir, targetDurSec, runActions) {
  fs.mkdirSync(clipDir, { recursive: true });
  for (const fn of fs.readdirSync(clipDir)) {
    if (fn.endsWith(".jpg") || fn.endsWith(".png")) {
      fs.unlinkSync(path.join(clipDir, fn));
    }
  }

  const totalOutFrames = Math.round(targetDurSec * OUT_FPS);
  const initShot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: JPEG_QUALITY });
  const initBuf = Buffer.from(initShot.data, "base64");
  const initSz = parseJpegSize(initBuf);
  if (!initSz || initSz.width !== TARGET_W || initSz.height !== TARGET_H) {
    throw new Error(`Resolution mismatch: ${JSON.stringify(initSz)}, want ${TARGET_W}x${TARGET_H}`);
  }

  const rawFrames = [{ relSec: 0, buf: initBuf }];
  let recording = true;
  let verifiedSize = initSz;
  const marks = {};
  const t0Wall = performance.now();

  const onFrame = async (ev) => {
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId });
    } catch {}
    if (!recording) return;
    const buf = Buffer.from(ev.data, "base64");
    verifiedSize = parseJpegSize(buf) || verifiedSize;
    rawFrames.push({ relSec: Math.max(0, (performance.now() - t0Wall) / 1000), buf });
  };
  cdp.on("Page.screencastFrame", onFrame);

  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: JPEG_QUALITY,
    maxWidth: TARGET_W,
    maxHeight: TARGET_H,
    everyNthFrame: 1,
  });

  const waitUntil = async (sec) => {
    const rem = sec * 1000 - (performance.now() - t0Wall);
    if (rem > 4) await sleep(rem);
  };
  const mark = (k, extra = {}) => {
    const s = Number(((performance.now() - t0Wall) / 1000).toFixed(3));
    marks[k] = { sec: s, frame: Math.round(s * OUT_FPS), ...extra };
    console.log(`  [mark] ${k} @ ${s}s (f${Math.round(s * OUT_FPS)})`);
  };

  await runActions({ waitUntil, mark });
  await waitUntil(targetDurSec);

  recording = false;
  try {
    await cdp.send("Page.stopScreencast");
  } catch {}
  cdp.off("Page.screencastFrame", onFrame);

  rawFrames.sort((a, b) => a.relSec - b.relSec);
  let rawIdx = 0;
  for (let f = 0; f < totalOutFrames; f++) {
    const tTarget = f / OUT_FPS;
    while (rawIdx + 1 < rawFrames.length && rawFrames[rawIdx + 1].relSec <= tTarget + 0.008) {
      rawIdx++;
    }
    fs.writeFileSync(path.join(clipDir, `f${String(f + 1).padStart(3, "0")}.jpg`), rawFrames[rawIdx].buf);
  }

  return {
    pixelSize: verifiedSize,
    totalFrames: totalOutFrames,
    durSec: targetDurSec,
    rawFrameCount: rawFrames.length,
    marks,
  };
}

async function main() {
  if (!fs.existsSync(path.join(WEB_DIST_DIR, "index.html"))) {
    throw new Error(`Missing web dist build at ${WEB_DIST_DIR}`);
  }
  const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
  const runClip1 = !onlyArg || onlyArg === "clip01";
  const runClip2 = !onlyArg || onlyArg === "clip02";
  const manifestPath = path.join(OUT_BASE, "manifest-vertical.json");
  const prevManifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};

  fs.mkdirSync(OUT_BASE, { recursive: true });
  console.log(`[0/5] Zero-socket Playwright route interceptor serving ${WEB_DIST_DIR} (540x960@2x, only=${onlyArg || "all"})`);

  const browser = await chromium.launch({
    executablePath: BROWSER_EXE,
    headless: true,
    args: [
      `--force-device-scale-factor=${DPR}`,
      `--window-size=${TARGET_W},${TARGET_H}`,
      "--autoplay-policy=no-user-gesture-required",
      "--mute-audio",
      "--use-gl=angle",
      "--enable-webgl",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: DPR,
      isMobile: true,
      hasTouch: true,
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });
    await context.addInitScript(INIT_SCRIPT);
    const page = await context.newPage();

    await page.route(`${SITE_ORIGIN}/**`, (route) => fulfillFromDist(route, WEB_DIST_DIR));
    await page.route("**/*", (route) => {
      const u = route.request().url();
      if (u.startsWith(SITE_ORIGIN) || u.startsWith("data:") || u.startsWith("blob:")) {
        return route.fallback();
      }
      return route.abort();
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: DPR,
      mobile: true,
    });

    console.log(`[1/5] Navigating to ${SITE_ORIGIN}${EP07_PATH} (100% local dist)...`);
    await page.goto(`${SITE_ORIGIN}${EP07_PATH}`, { waitUntil: "networkidle", timeout: 45000 });
    await page.evaluate(() => window.__ep07InjectVerticalSafeCss());
    await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
    await sleep(900);

    let readingAnchor = prevManifest.readingAnchor || null;
    let clip1Res = prevManifest.clips?.clip01_v_reading || null;
    let topLayout = prevManifest.topLayout || null;
    let vinylExtendedComp = prevManifest.vinylExtendedComp || null;
    let lightsOutCoverComp = prevManifest.lightsOutCoverComp || null;
    let clip2Res = prevManifest.clips?.clip02_v_vinyl_lightsout || null;

    const sx = TARGET_W / VIEWPORT.width; // 2.0
    const sy = TARGET_H / VIEWPORT.height; // 2.0

    // 预热 A：录制 Clip 2 前先预热 theme-song.mp4 与熄灯听画高清封面大图
    if (runClip2) {
      console.log("[2/5] Pre-warming local theme-song.mp4 & lights-out immersion cover...");
      await page.locator('[data-testid="console-tab-music"]').scrollIntoViewIfNeeded();
      await page.locator('[data-testid="console-tab-music"]').click();
      await sleep(250);
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll("button"));
        const p = btns.find((b) => {
          const t = (b.innerText || "").trim();
          const aria = b.getAttribute("aria-label") || "";
          return b.getBoundingClientRect().width > 0 && (t.includes("播放") || aria.includes("播放"));
        });
        if (p) p.click();
      });
      await sleep(450);
      await seekActiveAudio(page, 168.40, "theme-song.mp4", true);
      const songAdv = await waitForAudioAdvancing(page, 168.2, "theme-song.mp4", 12000);
      console.log("  [prebuf] theme-song advancing at:", songAdv);

      // 预热熄灯大图（杜绝正式录制时渐进解码黑块）
      await page.locator('[data-testid="enter-immersion-btn"]').click();
      await sleep(1500);
      await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll("img"));
        await Promise.all(
          imgs.map((im) =>
            im.complete && im.naturalWidth > 0
              ? im.decode?.().catch(() => {})
              : new Promise((res) => {
                  im.addEventListener("load", () => res(), { once: true });
                  im.addEventListener("error", () => res(), { once: true });
                  setTimeout(res, 2500);
                }),
          ),
        );
      });
      await page.evaluate(() => {
        const exitBtn = Array.from(document.querySelectorAll("button")).find((b) =>
          (b.innerText || "").includes("亮灯"),
        );
        if (exitBtn) exitBtn.click();
      });
      await sleep(450);
    }

    if (runClip1) {
      // 预热 B：切回「听我读」，跳至 393.25s（S05-P03-01 前 0.30s），上方自然淡呈 S05-P02 语境，下方笔刷逐字扫亮 S05-P03-01「安静的好奇。」
      console.log("[3/5] Pre-buffering local narration audio.mp4 @ 393.25s for Clip 1 (reading)...");
      await page.locator('[data-testid="console-tab-narration"]').scrollIntoViewIfNeeded();
      await page.locator('[data-testid="console-tab-narration"]').click();
      await sleep(250);
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll("button"));
        const playBtn = btns.find((b) => {
          const t = (b.innerText || "").trim();
          const aria = b.getAttribute("aria-label") || "";
          return b.getBoundingClientRect().width > 0 && (t === "听我读" || aria.includes("播放朗读"));
        });
        if (playBtn) playBtn.click();
      });
      await sleep(500);
      await seekActiveAudio(page, 393.25, "audio.mp4", true);
      const narAdv = await waitForAudioAdvancing(page, 393.0, "audio.mp4", 12000);
      console.log("  [prebuf] narration advancing at:", narAdv);
      await sleep(500);

      await page.evaluate(() => {
        const followBtn = document.querySelector('[data-testid="transcript-follow-toggle"]');
        if (followBtn && (followBtn.getAttribute("aria-label") || "").includes("关闭")) {
          followBtn.click();
        }
      });
      await sleep(150);
      await page.evaluate(() => {
        document.body.removeAttribute("data-hide-mini-dock");
        document.body.setAttribute("data-reading-clean", "1");
        // 仅在正文 article 内轻隐 S05-P02 之前的自然段与文末落款，聚焦收官语境 S05-P02 + 焦点亮段 S05-P03（不误伤顶部简介）
        const ps = Array.from(document.querySelectorAll('[data-testid="spread-right-page"] article p'));
        const prevIdx = ps.findIndex((el) =>
          (el.textContent || "").includes("但这些终归只是用我手里的旧尺子"),
        );
        const focusIdx = ps.findIndex((el) =>
          (el.textContent || "").includes("一份安静的好奇"),
        );
        const startShow = prevIdx >= 0 ? prevIdx : focusIdx;
        if (startShow > 0) {
          for (let i = 0; i < startShow; i++) {
            ps[i].style.opacity = "0";
          }
        }
        if (focusIdx >= 0) {
          for (let i = focusIdx + 1; i < ps.length; i++) {
            ps[i].style.opacity = "0";
          }
          const article = document.querySelector('[data-testid="spread-right-page"] article');
          if (article) {
            for (const child of Array.from(article.children)) {
              if (child.tagName !== "P" && !child.contains(ps[startShow]) && !child.contains(ps[focusIdx])) {
                const txt = (child.textContent || "").trim();
                if (txt.includes("Being") || txt.includes("写于") || txt.includes("2026")) {
                  child.style.opacity = "0";
                }
              }
            }
          }
        }
        // 将 S05-P02 顶边稳停在视口 y=200px（物理 400px），中展语境+收官压轴段，下留纯暗空区放展签与悬浮播条
        const para = startShow >= 0 ? ps[startShow] : null;
        if (para) {
          const r = para.getBoundingClientRect();
          window.scrollBy({ top: r.top - 200, behavior: "instant" });
        }
      });
      await sleep(300);

      readingAnchor = await page.evaluate(
        ([scaleX, scaleY]) => {
          const candidates = Array.from(document.querySelectorAll('[data-testid="spread-right-page"] article p')).filter((n) => {
            const txt = (n.textContent || "").trim();
            const r = n.getBoundingClientRect();
            return txt.includes("安静的好奇") && r.height > 10 && r.top > 120;
          });
          candidates.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
          const el = candidates[0];
          if (!el) return { scrollY: window.scrollY, found: false };
          const r = el.getBoundingClientRect();
          let endVx = r.x + r.width * 0.65;
          let endVy = r.y + r.height * 0.85;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const val = node.nodeValue || "";
            const idx = val.indexOf("好奇");
            if (idx >= 0) {
              const range = document.createRange();
              const endOffset = Math.min(val.length, idx + 3);
              range.setStart(node, idx);
              range.setEnd(node, endOffset);
              const rects = range.getClientRects();
              if (rects.length > 0) {
                const last = rects[rects.length - 1];
                endVx = last.right;
                endVy = last.top + last.height * 0.5;
                break;
              }
            }
          }
          return {
            found: true,
            scrollY: Math.round(window.scrollY),
            text: (el.textContent || "").trim().slice(0, 90),
            vx: Number(r.x.toFixed(1)),
            vy: Number(r.y.toFixed(1)),
            vw: Number(r.width.toFixed(1)),
            vh: Number(r.height.toFixed(1)),
            comp: {
              x: Number((r.x * scaleX).toFixed(2)),
              y: Number((r.y * scaleY).toFixed(2)),
              w: Number((r.width * scaleX).toFixed(2)),
              h: Number((r.height * scaleY).toFixed(2)),
              endX: Number((endVx * scaleX).toFixed(2)),
              endY: Number((endVy * scaleY).toFixed(2)),
            },
          };
        },
        [sx, sy],
      );
      console.log("  [info] Reading anchor:", JSON.stringify(readingAnchor));

      await seekActiveAudio(page, 393.25, "audio.mp4", true);
      await hideCursor(page);

      const clip1Dir = path.join(OUT_BASE, "clip01_v_reading");
      console.log("[4/5] Recording Clip 1 (13.4s / 402f): mobile reading with coastal brush...");
      clip1Res = await recordClip(cdp, clip1Dir, 13.4, async ({ mark }) => {
        mark("reading_start");
      });
      console.log("  Clip 1 done:", clip1Res.pixelSize, "raw:", clip1Res.rawFrameCount);
    }

    if (runClip2) {
      console.log("[5/5] Preparing Clip 2 (top cover/vinyl -> click vinyl -> click lights-out)...");
      await seekActiveAudio(page, 393.25, "audio.mp4", false);
      await page.evaluate(() => {
        document.body.removeAttribute("data-reading-clean");
        document.body.setAttribute("data-hide-mini-dock", "1");
        for (const p of Array.from(document.querySelectorAll("p"))) {
          p.style.opacity = "";
        }
        const list = Array.from(new Set([...document.querySelectorAll("audio"), ...(window.__ep07Audios || [])]));
        for (const a of list) {
          try { a.pause(); } catch {}
        }
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      await sleep(600);

      topLayout = await page.evaluate(
        ([scaleX, scaleY]) => {
          const rectOf = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return {
              vx: r.x,
              vy: r.y,
              vw: r.width,
              vh: r.height,
              cx: r.x + r.width / 2,
              cy: r.y + r.height / 2,
              comp: {
                x: Number((r.x * scaleX).toFixed(2)),
                y: Number((r.y * scaleY).toFixed(2)),
                w: Number((r.width * scaleX).toFixed(2)),
                h: Number((r.height * scaleY).toFixed(2)),
                cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
                cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
              },
            };
          };
          const headerEl = document.querySelector("header");
          const headerBottom = headerEl ? Number((headerEl.getBoundingClientRect().bottom * scaleY).toFixed(2)) : 226;
          return {
            headerBottomCompY: headerBottom,
            cover: rectOf('[data-testid="sleeve-cover-trigger"]'),
            vinyl: rectOf('[data-testid="sleeve-vinyl-trigger"]'),
            lightsOutBtn: rectOf('[data-testid="enter-immersion-btn"]'),
            backHome: rectOf('[data-testid="back-to-gallery-link"]'),
            titleH1: rectOf('[data-testid="spread-right-page"] h1'),
            summaryP: rectOf('[data-testid="spread-right-page"] header p, [data-testid="spread-right-page"] p'),
          };
        },
        [sx, sy],
      );
      console.log("  [info] Top layout:", JSON.stringify(topLayout, null, 2));

      await hideCursor(page);
      vinylExtendedComp = null;
      lightsOutCoverComp = null;

      const clip2Dir = path.join(OUT_BASE, "clip02_v_vinyl_lightsout");
      console.log("  Recording Clip 2 (22.6s / 678f): vinyl needle drop (168.64s) -> lights-out theater (180.00s)...");
      clip2Res = await recordClip(cdp, clip2Dir, 22.6, async ({ waitUntil, mark }) => {
        mark("top_ready");

        await waitUntil(0.14);
        const vinylClickX = topLayout.cover.vx + topLayout.cover.vw + 18;
        const vinylClickY = topLayout.cover.cy + 6;
        await showCursorAt(page, topLayout.cover.cx + 16, topLayout.cover.vy + topLayout.cover.vh + 86);
        await glideTo(page, vinylClickX, vinylClickY, 440, -24);

        // t=0.70s (clip2 f21 -> comp f765+21=f786 / 26.20s): 精准落针！
        await waitUntil(0.67);
        await page.evaluate(([px, py]) => window.__ep07CursorClickFx(px, py), [vinylClickX, vinylClickY]);
        await page.mouse.click(vinylClickX, vinylClickY);
        mark("vinyl_clicked", {
          compX: Number((vinylClickX * sx).toFixed(2)),
          compY: Number((vinylClickY * sy).toFixed(2)),
        });

        await sleep(55);
        // 补偿 ~180ms 渲染/缓冲，精准对齐原曲 168.64s Final Chorus 起始
        const seekRes = await seekActiveAudio(page, 168.46, "theme-song.mp4", true);
        console.log("  [info] Seek theme-song:", JSON.stringify(seekRes));

        await sleep(320);
        vinylExtendedComp = await page.evaluate(
          ([scaleX, scaleY]) => {
            const el = document.querySelector('[data-testid="sleeve-vinyl-trigger"]');
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return {
              cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
              cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
              r: Number(((r.width / 2) * scaleX).toFixed(2)),
              rightEdgeX: Number((r.right * scaleX).toFixed(2)),
            };
          },
          [sx, sy],
        );
        mark("vinyl_extended", vinylExtendedComp || {});

        await hideCursor(page);

        // 11.46s -> 12.03s (clip2 f361 -> comp f765+361=f1126 / 37.53s): 精准踩在 180.00s (-39.5dB) 真空谷底点开「熄灯听画」
        await waitUntil(11.46);
        const liveLightsBtn = await page.evaluate(() => {
          const el = document.querySelector('[data-testid="enter-immersion-btn"]');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
        });
        const lb = liveLightsBtn || { cx: topLayout.lightsOutBtn.cx, cy: topLayout.lightsOutBtn.cy };
        await showCursorAt(page, lb.cx - 42, lb.cy + 112);
        await glideTo(page, lb.cx, lb.cy, 440, 14);

        await waitUntil(12.03);
        await page.evaluate(([px, py]) => window.__ep07CursorClickFx(px, py), [lb.cx, lb.cy]);
        await page.locator('[data-testid="enter-immersion-btn"]').click();
        mark("lightsout_clicked", {
          compX: Number((lb.cx * sx).toFixed(2)),
          compY: Number((lb.cy * sy).toFixed(2)),
        });

        await sleep(220);
        await hideCursor(page);

        await sleep(700);
        lightsOutCoverComp = await page.evaluate(
          ([scaleX, scaleY]) => {
            const overlay = document.querySelector('[data-testid="darkroom-immersion-overlay"]');
            if (!overlay) return null;
            const imgs = Array.from(overlay.querySelectorAll("img")).filter((im) => {
              const r = im.getBoundingClientRect();
              return r.width > 140 && Math.abs(r.width - r.height) < 12;
            });
            if (!imgs.length) return null;
            imgs.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
            const r = imgs[0].getBoundingClientRect();
            const vinylBtn = overlay.querySelector('button[aria-label*="黑胶"]');
            const vr = vinylBtn ? vinylBtn.getBoundingClientRect() : null;
            return {
              x: Number((r.x * scaleX).toFixed(2)),
              y: Number((r.y * scaleY).toFixed(2)),
              w: Number((r.width * scaleX).toFixed(2)),
              h: Number((r.height * scaleY).toFixed(2)),
              cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
              cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
              vinylRightEdgeX: vr ? Number((vr.right * scaleX).toFixed(2)) : null,
            };
          },
          [sx, sy],
        );
        mark("lightsout_settled", { cover: lightsOutCoverComp });
      });
    }

    const manifest = {
      recordedAt: new Date().toISOString(),
      source: `local:${WEB_DIST_DIR}${EP07_PATH}`,
      viewport: VIEWPORT,
      dpr: DPR,
      pixelSize: { width: TARGET_W, height: TARGET_H },
      fps: OUT_FPS,
      readingAnchor,
      topLayout,
      vinylExtendedComp,
      lightsOutCoverComp,
      clips: {
        clip01_v_reading: {
          dir: "being-small-world-ep07/clips-v1080/clip01_v_reading",
          ...clip1Res,
        },
        clip02_v_vinyl_lightsout: {
          dir: "being-small-world-ep07/clips-v1080/clip02_v_vinyl_lightsout",
          ...clip2Res,
        },
      },
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.log(`\nALL DONE! Manifest written to ${manifestPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
