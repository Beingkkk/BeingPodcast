// BeingSmallWorldEP01 · 官网真 2.8K (2880x1620 @ 30fps) 一镜到底暗房实拍录制脚本
// 单镜头连续录制 22.6s（678f @ 30fps），零切缝、零路由白屏、绝对时钟 performance.now() 调度：
//   0.00s -- 8.60s (comp 10.40s -- 19.00s): EP01 暗房阅读页，琥珀颜料笔刷随原声 S04-P03-02 + P04-01 一气呵成扫亮「乐观那一步」
//   8.60s -- 9.20s (comp 19.00s -- 19.60s): 光标优雅滑向左下方《乐观那一步》按钮并精准落点点击（同步 seek 原声歌至 166.9s 清唱起拍）
//   9.20s -- 13.70s (comp 19.60s -- 24.10s): 黑胶优雅滑出旋转，右侧显示歌词第一句「我能确认的地方很小，只够脚尖稳稳站住」
//   13.70s -- 14.15s (comp 24.10s -- 24.55s): 光标弧线滑向右上角「熄灯听画」按钮轻点
//   14.15s -- 22.60s (comp 24.55s -- 33.00s): 剧场熄灯！居中高清书桌油画 + 下方实时同步大字歌词「不拿它赌一个明天，也不和黑夜争胜负」
// 同时自动测量并写入 1920x1080 像素精确坐标（封面矩形、黑胶中心半径、顶栏 TIASAILE 图标坐标、各点击按钮坐标）至 manifest.json！
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const require = createRequire(path.resolve(VIDEO_ROOT, "../web/package.json"));
const { chromium } = require("@playwright/test");

const SITE_URL = "https://podcast.being.net.ai";
const EP01_PATH = "/episode/ep-01-small-foothold";
const BROWSER_EXE = path.join(
  VIDEO_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const OUT_BASE = path.join(VIDEO_ROOT, "public/being-small-world-ep01/clips-28k");

const VIEWPORT = { width: 1440, height: 810 };
const DPR = 2.0;
const TARGET_W = Math.round(VIEWPORT.width * DPR); // 2880
const TARGET_H = Math.round(VIEWPORT.height * DPR); // 1620
const OUT_FPS = 30;
const JPEG_QUALITY = 95;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

  window.__ep01CursorReady = () => {
    if (document.getElementById("__ep01_cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      * { cursor: none !important; }
      #__ep01_cursor {
        position: fixed;
        left: -120px;
        top: -120px;
        width: 30px;
        height: 30px;
        pointer-events: none;
        z-index: 2147483647;
        opacity: 0;
        transform-origin: 4px 3px;
        transition: opacity 0.22s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 8px rgba(244, 224, 182, 0.28));
      }
      #__ep01_cursor.v8-visible { opacity: 1; }
      #__ep01_cursor.v8-down { transform: scale(0.82) rotate(-5deg); }
      .__ep01_aura {
        position: fixed;
        width: 48px;
        height: 48px;
        margin-left: -24px;
        margin-top: -24px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(242, 212, 152, 0.28) 0%, rgba(245, 242, 235, 0.06) 54%, transparent 76%);
        pointer-events: none;
        z-index: 2147483644;
        opacity: 0;
        transition: opacity 0.22s ease;
      }
      .__ep01_aura.v8-visible { opacity: 1; }
      .__ep01_rip {
        position: fixed;
        width: 24px;
        height: 24px;
        margin-left: -12px;
        margin-top: -12px;
        border-radius: 50%;
        border: 1.5px solid rgba(242, 212, 152, 0.90);
        box-shadow: 0 0 18px rgba(242, 212, 152, 0.40);
        pointer-events: none;
        z-index: 2147483645;
        animation: __ep01_rip_fx 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes __ep01_rip_fx {
        0% { transform: scale(0.6); opacity: 0.95; }
        100% { transform: scale(3.1); opacity: 0; }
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
      <svg viewBox="0 0 32 32" width="30" height="30" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6.2 3.8 L24.6 16.4 L16.2 18.2 L12.0 26.2 Z" fill="#F5F2EB" stroke="#0B0A0C" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M7.8 6.4 L21.4 15.8 L15.2 17.1 L12.2 22.8 Z" fill="rgba(232, 201, 132, 0.26)" />
      </svg>
    `;
    document.body.appendChild(el);
  };

  window.__ep01CursorPos = (x, y, visible = true, tiltDeg = 0) => {
    window.__ep01CursorReady();
    const el = document.getElementById("__ep01_cursor");
    const aura = document.getElementById("__ep01_aura");
    if (el) {
      el.style.left = `${x - 5}px`;
      el.style.top = `${y - 3}px`;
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

let curX = 720;
let curY = 420;

async function showCursorAt(page, x, y) {
  curX = x;
  curY = y;
  await page.mouse.move(x, y);
  await page.evaluate(([px, py]) => window.__ep01CursorPos(px, py, true, 0), [x, y]);
}

async function hideCursor(page) {
  await page.evaluate(() => window.__ep01CursorPos(-120, -120, false, 0));
}

async function glideTo(page, tx, ty, durMs = 420, arcOffset = 24) {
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

async function seekActiveAudio(page, targetSec, onlySrcSubstr = null) {
  return await page.evaluate(
    ([sec, sub]) => {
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
          if (a.paused) a.play().catch(() => {});
          count++;
        } catch {}
      }
      return { count, srcs: uniq.map((a) => ({ src: (a.currentSrc || a.src || "").slice(-40), t: Number(a.currentTime.toFixed(2)), paused: a.paused, rs: a.readyState })) };
    },
    [targetSec, onlySrcSubstr],
  );
}

async function waitForAudioAdvancing(page, minSec, onlySrcSubstr = null, timeoutMs = 20000) {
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
    await sleep(120);
  }
  return -1;
}

const LOCAL_NAR_MP4 = path.join(PROJECT_DIR, "resource/audio/ep01-narration.mp4");
const LOCAL_SONG_MP4 = path.join(PROJECT_DIR, "resource/audio/ep01-theme-song.mp4");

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

async function main() {
  fs.mkdirSync(OUT_BASE, { recursive: true });
  const browser = await chromium.launch({
    executablePath: BROWSER_EXE,
    headless: true,
    args: [
      "--force-device-scale-factor=2",
      "--window-size=2880,1620",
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

  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DPR });
  await context.addInitScript(INIT_SCRIPT);
  const page = await context.newPage();

  // 本地 0ms 零延迟拦截音频流（支持 HTTP 206 Range），彻底消灭云端缓冲导致的「正在缓冲原声音频…」提示与歌词延迟！
  await page.route("**/ep-01-small-foothold/audio.mp4*", (route) => serveLocalRange(route, LOCAL_NAR_MP4, "audio/mp4"));
  await page.route("**/ep-01-small-foothold/theme-song.mp4*", (route) => serveLocalRange(route, LOCAL_SONG_MP4, "audio/mp4"));

  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    deviceScaleFactor: DPR,
    mobile: false,
  });

  console.log("[1/4] Navigating to EP01 darkroom page...");
  await page.goto(`${SITE_URL}${EP01_PATH}`, { waitUntil: "networkidle", timeout: 45000 });
  await sleep(900);

  // 预热步骤 A：点开《乐观那一步》并用本地 0ms 音频预热解码，确保切歌瞬间立即可播零缓冲提示
  console.log("[1.5/4] Pre-buffering local theme-song.mp4 @ 166.52s...");
  await page.locator('[data-testid="console-tab-music"]').click();
  await sleep(300);
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const p = btns.find((b) => {
      const r = b.getBoundingClientRect();
      const txt = (b.innerText || "").trim();
      return r.y > 600 && r.y < 760 && (txt.includes("播放") || txt.includes("乐") || txt.includes("原声"));
    });
    if (p) p.click();
  });
  await sleep(500);
  await seekActiveAudio(page, 166.52, "theme-song.mp4");
  const songAdv = await waitForAudioAdvancing(page, 166.2, "theme-song.mp4", 12000);
  console.log("  [prebuf] theme-song advancing at:", songAdv);

  // 预热步骤 A2：提前点开一次「熄灯听画」等封面大图完全解码进浏览器内存缓存再退回，彻底杜绝实拍切入熄灯时封面自上而下缓冲的黑块瑕疵！
  console.log("[1.8/4] Pre-warming lights-out immersion cover image in Chrome cache...");
  await page.locator('[data-testid="enter-immersion-btn"]').click();
  await sleep(1600);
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

  // 预热步骤 B：切回「听我读」，点底部大白钮触发朗读加载并跳至 319.95s（S04 黄金落点），等页面滚动且琥珀颜料笔刷激活！
  console.log("[2/4] Pre-buffering local narration audio.mp4 @ 319.95s & scrolling to S04...");
  await page.locator('[data-testid="console-tab-narration"]').click();
  await sleep(350);
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const playBtn = btns.find((b) => {
      const r = b.getBoundingClientRect();
      const txt = (b.innerText || "").trim();
      return r.y > 600 && r.y < 760 && (txt === "听我读" || txt.includes("播放朗读"));
    });
    if (playBtn) playBtn.click();
  });
  await sleep(550);
  await seekActiveAudio(page, 319.95, "audio.mp4");
  const adv = await waitForAudioAdvancing(page, 319.7, "audio.mp4", 12000);
  console.log("  [prebuf] narration advancing at:", adv);
  await sleep(750);

  // 确保正文滚动条刚好把 S04-P03 与 S04-P04 优雅停在视野黄金中央（同时露出一丝下方未念出的「一个小出口」留白）
  await page.evaluate(() => {
    const target = Array.from(document.querySelectorAll("p, span, div")).find(
      (el) => el.childElementCount <= 4 && (el.textContent || "").includes("手边还有一件愿意做的事"),
    );
    if (target) {
      target.scrollIntoView({ behavior: "instant", block: "center" });
    }
  });
  await sleep(300);

  // 精确测量 1920x1080 合成像素坐标（cover / vinyl / buttons / lightsOut）
  const sx = 1920 / VIEWPORT.width;
  const sy = 1080 / VIEWPORT.height;
  const layout = await page.evaluate(([scaleX, scaleY]) => {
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
      musicTab: rectOf('[data-testid="console-tab-music"]'),
      lightsOutBtn: rectOf('[data-testid="enter-immersion-btn"]'),
      lyricsTab: rectOf('[data-testid="content-tab-lyrics"]'),
    };
  }, [sx, sy]);
  console.log("[info] Measured EP01 layout:", JSON.stringify(layout, null, 2));

  // 重新精准对齐 S04-P03-02 起句前 0.30s（319.96s），对应成片 10.20s 起播 -> 10.50s 开口「手边还有一件愿意做的事」
  await seekActiveAudio(page, 319.96, "audio.mp4");
  await hideCursor(page);

  const clipName = "clip01_ep01_darkroom_journey";
  const clipDir = path.join(OUT_BASE, clipName);
  fs.mkdirSync(clipDir, { recursive: true });
  const targetDurSec = 23.2;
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

  console.log("[3/4] Recording 23.2s single-take TRUE 2.8K darkroom journey...");
  mark("reading_start");

  // 0.00s -- 8.55s (comp 10.20s -- 18.75s): 零干扰静赏真实琥珀颜料笔刷随原声刷完「手边还有一件愿意做的事……我把这称为『乐观那一步』。」
  await waitUntil(8.55);
  // 8.55s: 光标自右侧文末温柔浮现，弧线滑向黑胶右露弧缘（sleeve-vinyl-trigger 可点击外缘，一次落针直接切歌旋转！）
  const vinylClickX = layout.cover.vx + layout.cover.vw + 28;
  const vinylClickY = layout.cover.cy + 10;
  await showCursorAt(page, 680, 520);
  await glideTo(page, vinylClickX, vinylClickY, 540, 26);

  // 9.20s (补偿 ~100ms 合成器缓冲，精准踩中成片 19.50s 落针正拍！): 点击黑胶直接落针试听《乐观那一步》！
  await waitUntil(9.20);
  await page.evaluate(([px, py]) => window.__ep01CursorClickFx(px, py), [vinylClickX, vinylClickY]);
  await page.mouse.click(vinylClickX, vinylClickY);
  mark("vinyl_clicked", {
    compX: Number((vinylClickX * sx).toFixed(2)),
    compY: Number((vinylClickY * sy).toFixed(2)),
  });

  // 立刻把本地 0ms 缓冲的《乐观那一步》播放进度精准锁至 166.65s（紧接清唱第一句「我能确认的地方很小，只够脚尖稳稳站住」）
  await sleep(60);
  const seekRes = await seekActiveAudio(page, 166.65, "theme-song.mp4");
  console.log("  [info] Seek theme-song:", JSON.stringify(seekRes));
  // 顺手确保右侧歌词滚动到高潮高亮行「我能确认的地方很小」进入视野正中！
  await sleep(220);
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll("p, div, button, span")).filter(
      (el) => el.childElementCount <= 2 && (el.textContent || "").includes("我能确认的地方很小"),
    );
    const last = els[els.length - 1];
    if (last) last.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // 测量点击后黑胶伸出的实时位置
  await sleep(260);
  const vinylPlaying = await page.evaluate(([scaleX, scaleY]) => {
    const el = document.querySelector('[data-testid="sleeve-vinyl-trigger"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
      cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
      r: Number(((r.width / 2) * scaleX).toFixed(2)),
    };
  }, [sx, sy]);
  mark("vinyl_extended", vinylPlaying || {});

  // 9.85s: 退隐光标，让观众安静欣赏旋转黑胶与右侧同步歌词（约 4.0s）
  await hideCursor(page);

  // 13.95s (comp 24.15s): 第一句清唱快结束，光标从右侧轻轻浮现并弧线滑向右上角「熄灯听画」按钮！
  await waitUntil(13.95);
  const liveLightsBtn = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="enter-immersion-btn"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  });
  const lb = liveLightsBtn || { cx: layout.lightsOutBtn.cx, cy: layout.lightsOutBtn.cy };
  await showCursorAt(page, lb.cx - 110, lb.cy + 85);
  await glideTo(page, lb.cx, lb.cy, 460, -18);

  // 14.52s (补偿缓冲，精准踩中成片 24.83s 切入第二句清唱！): 点击真实「熄灯听画」！
  await waitUntil(14.52);
  await page.evaluate(([px, py]) => window.__ep01CursorClickFx(px, py), [lb.cx, lb.cy]);
  await page.locator('[data-testid="enter-immersion-btn"]').click();
  mark("lightsout_clicked", {
    compX: Number((lb.cx * sx).toFixed(2)),
    compY: Number((lb.cy * sy).toFixed(2)),
  });

  await sleep(220);
  await hideCursor(page);

  // 测量「熄灯听画」模式下居中高清油画的 1920x1080 精确像素坐标
  await sleep(750);
  const lightsOutCover = await page.evaluate(([scaleX, scaleY]) => {
    const imgs = Array.from(document.querySelectorAll("img")).filter((im) => {
      const r = im.getBoundingClientRect();
      return r.width > 300 && r.width < 600 && Math.abs(r.width - r.height) < 12 && r.x > 400;
    });
    if (!imgs.length) return null;
    const r = imgs[0].getBoundingClientRect();
    return {
      x: Number((r.x * scaleX).toFixed(2)),
      y: Number((r.y * scaleY).toFixed(2)),
      w: Number((r.width * scaleX).toFixed(2)),
      h: Number((r.height * scaleY).toFixed(2)),
      cx: Number(((r.x + r.width / 2) * scaleX).toFixed(2)),
      cy: Number(((r.y + r.height / 2) * scaleY).toFixed(2)),
    };
  }, [sx, sy]);
  mark("lightsout_settled", { cover: lightsOutCover });

  // 保持录制到 22.8s，完整覆盖「不拿它赌一个明天，也不和黑夜争胜负」实时歌词与呼吸微光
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

  const manifest = {
    recordedAt: new Date().toISOString(),
    siteUrl: `${SITE_URL}${EP01_PATH}`,
    viewport: VIEWPORT,
    dpr: DPR,
    pixelSize: verifiedSize,
    fps: OUT_FPS,
    totalFrames: totalOutFrames,
    durSec: targetDurSec,
    rawFrameCount: rawFrames.length,
    dir: `being-small-world-ep01/clips-28k/${clipName}`,
    layout,
    lightsOutCover,
    marks,
  };
  const manifestPath = path.join(OUT_BASE, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`[4/4] DONE! ${verifiedSize.width}x${verifiedSize.height} | ${rawFrames.length} raw -> ${totalOutFrames}f -> ${manifestPath}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
