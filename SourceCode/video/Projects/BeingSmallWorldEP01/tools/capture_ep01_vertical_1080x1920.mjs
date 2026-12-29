// BeingSmallWorldEP01 Vertical · 官网原生 9:16 手机暗房实拍录制脚本（精确 1080x1920 @ 30fps）
// 策略：方案 A 升级版（540x960 @ 2x = 精确 1080x1920，双侧严格 84px = 168px 物理暗房安全护栏 + 100% 离线本地 dist 直出）：
//   - 视口 540x960 @ 2.0x = 精确 1080x1920（整数 2x Retina 锐利渲染，内栏 372px 精确对齐真实 iPhone 排版比例）；
//   - 左右对称 84 CSS px（168 物理像素，占宽 15.6%）暗房安全边距，即使在 19.5:9 / 20:9 全面屏视频号满屏 cover 裁切下
//     仍保留 33--50px 物理可见呼吸留白，彻底消除「过于放大、左右贴边/裁字、黑胶右缘切边」通病；
//   - 顶栏下沉 112px、底栏上抬 216px 彻底避开手机刘海与视频号底栏；熄灯剧场画框+伸出黑胶严格收束在安全栏内；
//   - Playwright page.route 零端口内存直出 SourceCode/web/dist/（含 HTTP 206 Range）+ 提前点开「熄灯听画」预热大图缓存；
//   - 产出两段无缝衔接的高清帧序列：
//     1) clip01_v_reading (10.0s / 300f): 手机阅读页 S04 琥珀笔刷逐字扫亮「手边还有一件愿意做的事……乐观那一步」
//     2) clip02_v_vinyl_lightsout (14.8s / 444f): 手机顶部封面黑胶点落针旋转 -> 点顶栏「熄灯听画」进入纯黑剧场同步歌词
//   - 自动使用 DOM Range 精确测量「乐观那一步」尾字、顶栏底线、封面/黑胶/熄灯油画的 1080x1920 像素坐标并写入 manifest-vertical.json。
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const WEB_DIST_DIR = path.resolve(VIDEO_ROOT, "../web/dist");
const require = createRequire(path.resolve(VIDEO_ROOT, "../web/package.json"));
const { chromium } = require("@playwright/test");

const SITE_ORIGIN = "https://podcast.being.net.ai";
const EP01_PATH = "/episode/ep-01-small-foothold";
const BROWSER_EXE = path.join(
  VIDEO_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const OUT_BASE = path.join(VIDEO_ROOT, "public/being-small-world-ep01/clips-v1080");
const LOCAL_NAR_MP4 = path.join(PROJECT_DIR, "resource/audio/ep01-narration.mp4");
const LOCAL_SONG_MP4 = path.join(PROJECT_DIR, "resource/audio/ep01-theme-song.mp4");

// 540x960 @ 2.0x = 1080x1920：双侧 84 CSS px（168px 物理）护栏 -> 372 CSS px（744px 物理）黄金竖排阅读栏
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

function serveLocalRange(route, filePath, contentType = "audio/mp4") {
  const stat = fs.statSync(filePath);
  const total = stat.size;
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
        "Content-Type": contentType,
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
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(total),
      "Access-Control-Allow-Origin": "*",
    },
    body: buf,
  });
}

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
  const ext = path.extname(filePath).toLowerCase();
  const ct = MIME_MAP[ext] || "application/octet-stream";
  return serveLocalRange(route, filePath, ct);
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
  window.__ep01Audios = audios;

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!audios.includes(this)) audios.push(this);
    return origPlay.apply(this, args);
  };

  window.__ep01InjectVerticalSafeCss = () => {
    if (document.getElementById("__ep01_vertical_safe_css")) return;
    const style = document.createElement("style");
    style.id = "__ep01_vertical_safe_css";
    // 录屏期安全区微调（仅作用于无头录屏会话，绝不修改线上官网）：
    // 1) 540x960 @ 2.0x 下双侧严格留出 84 CSS px（168 物理像素，x = 168..912，内宽 372 CSS px = 744 物理像素）
    //    在 19.5:9 / 20:9 全面屏手机满屏 cover 播放时，双侧仍保有 33--50px 物理留白，阅读字号 1:1 齐平原生手机观感！
    // 2) 顶栏优雅下沉 56px（112px 物理像素），躲开手机刘海与视频号顶部 UI；隐藏「全部小世界」文字仅留宫格图标，让「熄灯听画」清晰展示且零拥挤
    // 3) 底部悬浮播放条上抬 108px（216px 物理像素）且左右严格对齐 84px 安全栏，彻底避开视频号底部栏
    // 4) 熄灯听画剧场四周收进安全栏，且画框+伸出黑胶锁定 288px（576px 物理），伸出黑胶右沿稳居 x <= 885px，绝不裁边！
    style.textContent = `
      ::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
      html, body { scrollbar-width: none !important; background-color: #0B0A0C !important; }

      /* 顶栏下移避开手机状态栏与视频号顶栏，纯实暗房底防正文上滑透字，左右严格收进 84px（168px 物理）安全栏 */
      header {
        padding-top: 56px !important;
        background-color: #0B0A0C !important;
      }
      body[data-reading-clean="1"] [data-testid="spread-right-page"] footer {
        opacity: 0 !important;
        pointer-events: none !important;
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

      /* 阅读区与顶部主列：双侧严格 84px（168px 物理）对称安全留白，内栏 372 CSS px */
      [data-testid="spread-right-page"] {
        padding-top: 26px !important;
        padding-left: 84px !important;
        padding-right: 84px !important;
        padding-bottom: 180px !important;
      }

      /* 阅读正文轻调至 18.5px（37px 物理），在 19.5:9 手机满屏下实观约 17.2pt，温润舒展不放大也不显小 */
      [data-testid="spread-right-page"] article {
        font-size: 18.5px !important;
        line-height: 2.08 !important;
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
        border: 1px solid rgba(232, 200, 140, 0.16) !important;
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

  window.__ep01CursorReady = () => {
    if (document.getElementById("__ep01_cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      * { cursor: none !important; }
      #__ep01_cursor {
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
        filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.68)) drop-shadow(0 0 7px rgba(244, 224, 182, 0.30));
      }
      #__ep01_cursor.v8-visible { opacity: 1; }
      #__ep01_cursor.v8-down { transform: scale(0.82) rotate(-5deg); }
      .__ep01_aura {
        position: fixed;
        width: 42px;
        height: 42px;
        margin-left: -21px;
        margin-top: -21px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(242, 212, 152, 0.30) 0%, rgba(245, 242, 235, 0.06) 54%, transparent 76%);
        pointer-events: none;
        z-index: 2147483644;
        opacity: 0;
        transition: opacity 0.22s ease;
      }
      .__ep01_aura.v8-visible { opacity: 1; }
      .__ep01_rip {
        position: fixed;
        width: 22px;
        height: 22px;
        margin-left: -11px;
        margin-top: -11px;
        border-radius: 50%;
        border: 1.5px solid rgba(242, 212, 152, 0.92);
        box-shadow: 0 0 14px rgba(242, 212, 152, 0.42);
        pointer-events: none;
        z-index: 2147483645;
        animation: __ep01_rip_fx 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes __ep01_rip_fx {
        0% { transform: scale(0.55); opacity: 0.95; }
        100% { transform: scale(3.0); opacity: 0; }
      }
    `;
    document.head.appendChild(style);

    const aura = document.createElement("div");
    aura.id = "__ep01_aura";
    aura.className = "__ep01_aura";
    document.body.appendChild(aura);

    const el = document.createElement("div");
    el.id = "__ep01_cursor";
    el.innerHTML = `
      <svg viewBox="0 0 32 32" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6.2 3.8 L24.6 16.4 L16.2 18.2 L12.0 26.2 Z" fill="#F5F2EB" stroke="#0B0A0C" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M7.8 6.4 L21.4 15.8 L15.2 17.1 L12.2 22.8 Z" fill="rgba(232, 201, 132, 0.28)" />
      </svg>
    `;
    document.body.appendChild(el);
  };

  window.__ep01CursorPos = (x, y, visible = true, tiltDeg = 0) => {
    window.__ep01CursorReady();
    const el = document.getElementById("__ep01_cursor");
    const aura = document.getElementById("__ep01_aura");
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

  window.__ep01CursorClickFx = (x, y) => {
    window.__ep01CursorReady();
    const el = document.getElementById("__ep01_cursor");
    if (el) {
      el.style.transform = "";
      el.classList.add("v8-down");
      setTimeout(() => el.classList.remove("v8-down"), 140);
    }
    const r = document.createElement("div");
    r.className = "__ep01_rip";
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
  await page.evaluate(([px, py]) => window.__ep01CursorPos(px, py, true, 0), [x, y]);
}

async function hideCursor(page) {
  await page.evaluate(() => window.__ep01CursorPos(-120, -120, false, 0));
}

async function glideTo(page, tx, ty, durMs = 420, arcOffset = 22) {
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
    const tilt = Math.max(-7, Math.min(7, vx * 0.22)) * (1 - Math.abs(u - 0.5) * 1.6);
    curX = nx;
    curY = ny;
    await page.mouse.move(nx, ny);
    await page.evaluate(([px, py, t]) => window.__ep01CursorPos(px, py, true, t), [nx, ny, tilt]);
    if (u >= 1 || now >= tEnd) break;
    const rem = tEnd - performance.now();
    if (rem > 14) await sleep(Math.min(14, rem - 2));
  }
  curX = tx;
  curY = ty;
  await page.mouse.move(tx, ty);
  await page.evaluate(([px, py]) => window.__ep01CursorPos(px, py, true, 0), [tx, ty]);
}

async function seekActiveAudio(page, targetSec, onlySrcSubstr = null, playIfPaused = true) {
  return await page.evaluate(
    ([sec, sub, shouldPlay]) => {
      const list = [
        ...Array.from(document.querySelectorAll("audio")),
        ...(window.__ep01Audios || []),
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
        ...(window.__ep01Audios || []),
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
  console.log(`[0/5] Zero-socket offline capture @ ${VIEWPORT.width}x${VIEWPORT.height}@${DPR}x (${TARGET_W}x${TARGET_H}), only=${onlyArg || "all"}`);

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

    // 优先本地锁定音轨，其余全走 SourceCode/web/dist/ 内存直出，100% 离线零延迟
    await page.route("**/ep-01-small-foothold/audio.mp4*", (route) =>
      fs.existsSync(LOCAL_NAR_MP4)
        ? serveLocalRange(route, LOCAL_NAR_MP4, "audio/mp4")
        : fulfillFromDist(route, WEB_DIST_DIR),
    );
    await page.route("**/ep-01-small-foothold/theme-song.mp4*", (route) =>
      fs.existsSync(LOCAL_SONG_MP4)
        ? serveLocalRange(route, LOCAL_SONG_MP4, "audio/mp4")
        : fulfillFromDist(route, WEB_DIST_DIR),
    );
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

    console.log(`[1/5] Navigating to ${SITE_ORIGIN}${EP01_PATH} (100% local dist)...`);
    await page.goto(`${SITE_ORIGIN}${EP01_PATH}`, { waitUntil: "networkidle", timeout: 45000 });
    await page.evaluate(() => window.__ep01InjectVerticalSafeCss());
    await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
    await sleep(900);

    const sx = TARGET_W / VIEWPORT.width; // 2.0
    const sy = TARGET_H / VIEWPORT.height; // 2.0

    const headerRect = await page.evaluate(([scaleX, scaleY]) => {
      const h = document.querySelector("header");
      if (!h) return null;
      const r = h.getBoundingClientRect();
      return {
        bottomCss: Number(r.bottom.toFixed(1)),
        bottomCompY: Number((r.bottom * scaleY).toFixed(1)),
        widthComp: Number((r.width * scaleX).toFixed(1)),
      };
    }, [sx, sy]);
    console.log("  [info] Header rect:", JSON.stringify(headerRect));

    let readingAnchor = prevManifest.readingAnchor || null;
    let clip1Res = prevManifest.clips?.clip01_v_reading || null;
    let topLayout = prevManifest.topLayout || null;
    let vinylExtendedComp = prevManifest.vinylExtendedComp || null;
    let lightsOutCoverComp = prevManifest.lightsOutCoverComp || null;
    let clip2Res = prevManifest.clips?.clip02_v_vinyl_lightsout || null;

    // 预热 A：提前点播本地 theme-song.mp4 & 提前点开一次「熄灯听画」解码高清封面进内存缓存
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
      await seekActiveAudio(page, 166.52, "theme-song.mp4", true);
      const songAdv = await waitForAudioAdvancing(page, 166.2, "theme-song.mp4", 12000);
      console.log("  [prebuf] theme-song advancing at:", songAdv);

      // 预热熄灯大图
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
      // 预热 B：切回「听我读」，点开朗读并跳至 319.96s（S04 黄金落点）
      console.log("[3/5] Pre-buffering local narration audio.mp4 @ 319.96s for Clip 1 (reading)...");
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
      await seekActiveAudio(page, 319.96, "audio.mp4", true);
      const narAdv = await waitForAudioAdvancing(page, 319.7, "audio.mp4", 12000);
      console.log("  [prebuf] narration advancing at:", narAdv);
      await sleep(500);

      // 关闭自动跟随并隐藏文末 AFTER READING / 下一篇卡片，让手写 Being 落款下方与底部悬浮条落在纯净暗房空区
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
        // 找到包含「手边还有一件愿意做的事」的完整段落 <p>，将顶边稳停在视口 y=275px（物理 550px），
        // 上承前段半收尾，中展两段黄金正文与 Being 手写落款，下留纯净暗房空间托起悬浮播条！
        const ps = Array.from(document.querySelectorAll("p")).filter((el) =>
          (el.textContent || "").includes("手边还有一件愿意做的事"),
        );
        const para = ps[0];
        if (para) {
          const r = para.getBoundingClientRect();
          window.scrollBy({ top: r.top - 275, behavior: "instant" });
        }
      });
      await sleep(300);

      // DOM Range 精确测量「乐观那一步」尾字坐标（用于彩蛋 2 金丝 0.00px 精准起笔）
      readingAnchor = await page.evaluate(([scaleX, scaleY]) => {
        const candidates = Array.from(document.querySelectorAll("p, span, div")).filter((n) => {
          const txt = (n.textContent || "").trim();
          const r = n.getBoundingClientRect();
          return txt.includes("乐观那一步") && txt.length < 220 && r.height > 10 && r.height < 260 && r.top > 120;
        });
        candidates.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
        const el = candidates[0];
        if (!el) return { scrollY: window.scrollY, found: false };
        const r = el.getBoundingClientRect();
        let endVx = r.x + r.width * 0.65;
        let endVy = r.y + r.height * 0.5;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const val = node.nodeValue || "";
          const idx = val.indexOf("那一步");
          if (idx >= 0) {
            const range = document.createRange();
            const endOffset = Math.min(val.length, idx + 4);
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
          text: (el.textContent || "").trim().slice(0, 50),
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
      }, [sx, sy]);
      console.log("  [info] Reading anchor:", JSON.stringify(readingAnchor));

      await seekActiveAudio(page, 319.96, "audio.mp4", true);
      await hideCursor(page);

      const clip1Dir = path.join(OUT_BASE, "clip01_v_reading");
      console.log("[4/5] Recording Clip 1 (10.0s / 300f): mobile reading with amber brush...");
      clip1Res = await recordClip(cdp, clip1Dir, 10.0, async ({ mark }) => {
        mark("reading_start");
      });
      console.log("  Clip 1 done:", clip1Res.pixelSize, "raw:", clip1Res.rawFrameCount);
    }

    // ============================================================================
    // Clip 2：回到顶部手机封面黑胶静息态 -> 0.68s 点击黑胶落针旋转 -> 5.98s 点击「熄灯听画」进入纯黑剧场
    // ============================================================================
    if (runClip2) {
      console.log("[5/5] Preparing Clip 2 (top cover/vinyl -> click vinyl -> click lights-out)...");
      await seekActiveAudio(page, 319.96, "audio.mp4", false);
      await page.evaluate(() => {
        document.body.removeAttribute("data-reading-clean");
        document.body.setAttribute("data-hide-mini-dock", "1");
        const list = Array.from(new Set([...document.querySelectorAll("audio"), ...(window.__ep01Audios || [])]));
        for (const a of list) {
          try { a.pause(); } catch {}
        }
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      await sleep(600);

      topLayout = await page.evaluate(([scaleX, scaleY]) => {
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
        return {
          cover: rectOf('[data-testid="sleeve-cover-trigger"]'),
          vinyl: rectOf('[data-testid="sleeve-vinyl-trigger"]'),
          lightsOutBtn: rectOf('[data-testid="enter-immersion-btn"]'),
          backHome: rectOf('[data-testid="back-to-gallery-link"]'),
          titleH1: rectOf('[data-testid="spread-right-page"] h1'),
        };
      }, [sx, sy]);
      console.log("  [info] Top layout:", JSON.stringify(topLayout, null, 2));

      await hideCursor(page);
      vinylExtendedComp = null;
      lightsOutCoverComp = null;

      const clip2Dir = path.join(OUT_BASE, "clip02_v_vinyl_lightsout");
      console.log("  Recording Clip 2 (14.8s / 444f): vinyl needle drop -> lights-out theater...");
      clip2Res = await recordClip(cdp, clip2Dir, 14.8, async ({ waitUntil, mark }) => {
        mark("top_ready");

        // 0.14s: 光标从下方偏右温柔浮现，弧线滑向封面右侧微露的黑胶边缘
        await waitUntil(0.14);
        const vinylClickX = topLayout.cover.vx + topLayout.cover.vw + 18;
        const vinylClickY = topLayout.cover.cy + 6;
        await showCursorAt(page, topLayout.cover.cx + 16, topLayout.cover.vy + topLayout.cover.vh + 86);
        await glideTo(page, vinylClickX, vinylClickY, 440, -24);

        // 0.68s (comp ~f757, 补偿合成器缓冲踩中 f759 落针正拍！): 点击黑胶直接落针播放《乐观那一步》！
        await waitUntil(0.68);
        await page.evaluate(([px, py]) => window.__ep01CursorClickFx(px, py), [vinylClickX, vinylClickY]);
        await page.mouse.click(vinylClickX, vinylClickY);
        mark("vinyl_clicked", {
          compX: Number((vinylClickX * sx).toFixed(2)),
          compY: Number((vinylClickY * sy).toFixed(2)),
        });

        await sleep(55);
        const seekRes = await seekActiveAudio(page, 166.65, "theme-song.mp4", true);
        console.log("  [info] Seek theme-song:", JSON.stringify(seekRes));

        await sleep(320);
        vinylExtendedComp = await page.evaluate(([scaleX, scaleY]) => {
          const el = document.querySelector('[data-testid="sleeve-vinyl-trigger"]');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
            cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
            r: Number(((r.width / 2) * scaleX).toFixed(2)),
            rightEdgeX: Number((r.right * scaleX).toFixed(2)),
          };
        }, [sx, sy]);
        mark("vinyl_extended", vinylExtendedComp || {});

        await hideCursor(page);

        // 5.42s (comp ~f899): 光标从右下柔滑向上方顶栏「熄灯听画」按钮
        await waitUntil(5.42);
        const liveLightsBtn = await page.evaluate(() => {
          const el = document.querySelector('[data-testid="enter-immersion-btn"]');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
        });
        const lb = liveLightsBtn || { cx: topLayout.lightsOutBtn.cx, cy: topLayout.lightsOutBtn.cy };
        await showCursorAt(page, lb.cx - 48, lb.cy + 128);
        await glideTo(page, lb.cx, lb.cy, 440, 16);

        // 5.98s (comp ~f916, 补偿缓冲踩中 f919 熄灯正拍！): 点击「熄灯听画」！
        await waitUntil(5.98);
        await page.evaluate(([px, py]) => window.__ep01CursorClickFx(px, py), [lb.cx, lb.cy]);
        await page.locator('[data-testid="enter-immersion-btn"]').click();
        mark("lightsout_clicked", {
          compX: Number((lb.cx * sx).toFixed(2)),
          compY: Number((lb.cy * sy).toFixed(2)),
        });

        await sleep(220);
        await hideCursor(page);

        await sleep(700);
        lightsOutCoverComp = await page.evaluate(([scaleX, scaleY]) => {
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
        }, [sx, sy]);
        mark("lightsout_settled", { cover: lightsOutCoverComp });
      });
    }

    const manifest = {
      recordedAt: new Date().toISOString(),
      siteUrl: `${SITE_ORIGIN}${EP01_PATH}`,
      viewport: VIEWPORT,
      dpr: DPR,
      pixelSize: { width: TARGET_W, height: TARGET_H },
      fps: OUT_FPS,
      headerRect,
      readingAnchor,
      topLayout,
      vinylExtendedComp,
      lightsOutCoverComp,
      clips: {
        clip01_v_reading: {
          dir: "being-small-world-ep01/clips-v1080/clip01_v_reading",
          ...(clip1Res || {}),
        },
        clip02_v_vinyl_lightsout: {
          dir: "being-small-world-ep01/clips-v1080/clip02_v_vinyl_lightsout",
          ...(clip2Res || {}),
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
