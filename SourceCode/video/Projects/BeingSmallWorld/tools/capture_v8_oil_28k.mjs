// Being 的世界 V8（印象派总序）· 新版官网真 2.8K (2880x1620 @ 30fps) 暗房画廊实拍录制脚本
// 录制 3 段极克制动作素描（不绑单篇叙事，纯展示新版印象派暗房空间的三种感官体验）：
//   1) clip01_pigment_gallery (9.0s): /worlds 开阔视角(1680x945@2x->2.8K) 精准踩拍轻触 01/02/03 三色 + 完整下滚巡展 04..07 画墙 + 落点 04 号抽出黑胶轻点直入阅读页
//   2) clip02_brush_reading   (9.5s): 单篇暗房阅读页，展示新版颜料笔刷高亮（transcript-brush-active）随声轻扫
//   3) clip03_vinyl_aura      (9.0s): 首页暗房巨幕舞台，点击黑胶落针旋转 + 油画厚涂光晕呼吸
// 支持 --only=clip01 / --only=clip02 / --only=clip03 单独重录指定片段，保留其余已过审片段与 manifest！
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const require = createRequire(path.resolve(VIDEO_ROOT, "../web/package.json"));
const { chromium } = require("@playwright/test");

const SITE_URL = "https://podcast.being.net.ai";
const BROWSER_EXE = path.join(
  VIDEO_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const OUT_BASE = path.join(VIDEO_ROOT, "public/being-small-world/v8-clips-28k");

const VIEWPORT = { width: 1440, height: 810 };
const DPR = 2.0;
const TARGET_W = Math.round(VIEWPORT.width * DPR); // 2880
const TARGET_H = Math.round(VIEWPORT.height * DPR); // 1620
const OUT_FPS = 30;
const JPEG_QUALITY = 96;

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
  window.__v8Audios = audios;

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!audios.includes(this)) audios.push(this);
    return origPlay.apply(this, args);
  };

  window.__v8CursorReady = () => {
    if (document.getElementById("__v8_cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      * { cursor: none !important; }
      #__v8_cursor {
        position: fixed;
        left: -120px;
        top: -120px;
        width: 30px;
        height: 30px;
        pointer-events: none;
        z-index: 2147483647;
        opacity: 0;
        transform-origin: 4px 3px;
        transition: opacity 0.24s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 8px rgba(244, 224, 182, 0.25));
      }
      #__v8_cursor.v8-visible { opacity: 1; }
      #__v8_cursor.v8-down { transform: scale(0.82) rotate(-5deg); }
      .__v8_aura {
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
        transition: opacity 0.24s ease;
      }
      .__v8_aura.v8-visible { opacity: 1; }
      .__v8_rip {
        position: fixed;
        width: 24px;
        height: 24px;
        margin-left: -12px;
        margin-top: -12px;
        border-radius: 50%;
        border: 1.5px solid rgba(242, 212, 152, 0.88);
        box-shadow: 0 0 18px rgba(242, 212, 152, 0.36);
        pointer-events: none;
        z-index: 2147483645;
        animation: __v8_rip_fx 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      @keyframes __v8_rip_fx {
        0% { transform: scale(0.6); opacity: 0.95; }
        100% { transform: scale(3.1); opacity: 0; }
      }
    `;
    document.head.appendChild(style);

    const aura = document.createElement("div");
    aura.id = "__v8_aura";
    aura.className = "__v8_aura";
    document.body.appendChild(aura);

    const el = document.createElement("div");
    el.id = "__v8_cursor";
    el.innerHTML = `
      <svg viewBox="0 0 32 32" width="30" height="30" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6.2 3.8 L24.6 16.4 L16.2 18.2 L12.0 26.2 Z" fill="#F5F2EB" stroke="#0B0A0C" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M7.8 6.4 L21.4 15.8 L15.2 17.1 L12.2 22.8 Z" fill="rgba(232, 201, 132, 0.24)" />
      </svg>
    `;
    document.body.appendChild(el);
  };

  window.__v8CursorPos = (x, y, visible = true, tiltDeg = 0) => {
    window.__v8CursorReady();
    const el = document.getElementById("__v8_cursor");
    const aura = document.getElementById("__v8_aura");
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

  window.__v8CursorClickFx = (x, y) => {
    window.__v8CursorReady();
    const el = document.getElementById("__v8_cursor");
    if (el) {
      el.style.transform = "";
      el.classList.add("v8-down");
      setTimeout(() => el.classList.remove("v8-down"), 140);
    }
    const r = document.createElement("div");
    r.className = "__v8_rip";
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
  await page.evaluate(([px, py]) => window.__v8CursorPos(px, py, true, 0), [x, y]);
}

async function hideCursor(page) {
  await page.evaluate(() => window.__v8CursorPos(-120, -120, false, 0));
}

async function glideTo(page, tx, ty, durMs = 480, arcOffset = 28) {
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
    // 对称 S 曲线（easeInOutCubic）：起落柔和，穿越色块 8px 缝隙时处于峰值速度零滞留！
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const inv = 1 - ease;
    const nx = inv * inv * sx + 2 * inv * ease * cx + ease * ease * tx;
    const ny = inv * inv * sy + 2 * inv * ease * cy + ease * ease * ty;
    const vx = nx - curX;
    const tilt = Math.max(-7, Math.min(7, vx * 0.22)) * (1 - Math.abs(u - 0.5) * 1.6);
    curX = nx;
    curY = ny;
    await page.mouse.move(nx, ny);
    await page.evaluate(([px, py, t]) => window.__v8CursorPos(px, py, true, t), [nx, ny, tilt]);
    if (u >= 1 || now >= tEnd) break;
    const rem = tEnd - performance.now();
    if (rem > 14) await sleep(Math.min(14, rem - 2));
  }
  curX = tx;
  curY = ty;
  await page.mouse.move(tx, ty);
  await page.evaluate(([px, py]) => window.__v8CursorPos(px, py, true, 0), [tx, ty]);
}

async function waitForImagesLoaded(page) {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete && img.naturalWidth > 0
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener("load", res, { once: true });
              img.addEventListener("error", res, { once: true });
              setTimeout(res, 5000);
            }),
      ),
    );
  });
}

async function seekActiveAudio(page, targetSec) {
  await page.evaluate((sec) => {
    const list = [
      ...Array.from(document.querySelectorAll("audio")),
      ...(window.__v8Audios || []),
    ];
    const uniq = Array.from(new Set(list));
    for (const a of uniq) {
      try {
        a.currentTime = sec;
        a.dispatchEvent(new Event("timeupdate"));
        if (a.paused) a.play().catch(() => {});
      } catch {
        // ignore
      }
    }
  }, targetSec);
}

async function waitForAudioAdvancing(page, minSec, timeoutMs = 20000) {
  const t0 = performance.now();
  let firstT = null;
  while (performance.now() - t0 < timeoutMs) {
    const info = await page.evaluate(() => {
      const list = [
        ...Array.from(document.querySelectorAll("audio")),
        ...(window.__v8Audios || []),
      ];
      const uniq = Array.from(new Set(list));
      let best = { t: -1, readyState: 0, paused: true };
      for (const a of uniq) {
        if (!a.paused && a.currentTime >= best.t) {
          best = { t: a.currentTime, readyState: a.readyState, paused: a.paused };
        }
      }
      return best;
    });
    if (!info.paused && info.readyState >= 3 && info.t >= minSec) {
      if (firstT === null) firstT = info.t;
      else if (info.t - firstT >= 0.3) return info.t;
    }
    await sleep(140);
  }
  return -1;
}

async function recordClip(page, cdp, clipName, targetDurSec, directorFn, opts = {}) {
  const clipDir = path.join(OUT_BASE, clipName);
  fs.mkdirSync(clipDir, { recursive: true });
  const maxW = opts.maxWidth || TARGET_W;
  const maxH = opts.maxHeight || TARGET_H;

  const rawFrames = [];
  let recording = true;
  let t0Wall = 0;
  const marks = {};
  let verifiedSize = null;

  const onFrame = async (ev) => {
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId });
    } catch {
      // ignore
    }
    if (!recording) return;
    const buf = Buffer.from(ev.data, "base64");
    if (!verifiedSize) {
      verifiedSize = parseJpegSize(buf);
    }
    rawFrames.push({
      relSec: Math.max(0, (performance.now() - t0Wall) / 1000),
      buf,
    });
  };

  cdp.on("Page.screencastFrame", onFrame);

  const initShot = await cdp.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: JPEG_QUALITY,
  });
  const initBuf = Buffer.from(initShot.data, "base64");
  const initSz = parseJpegSize(initBuf);
  const expectShotW = opts.expectShotWidth || maxW;
  const expectShotH = opts.expectShotHeight || maxH;
  if (!initSz || initSz.width !== expectShotW || initSz.height !== expectShotH) {
    throw new Error(`${clipName} resolution mismatch: got ${JSON.stringify(initSz)}, want ${expectShotW}x${expectShotH}`);
  }

  t0Wall = performance.now();
  if (initSz.width === maxW && initSz.height === maxH) {
    rawFrames.push({ relSec: 0, buf: initBuf });
  }

  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: JPEG_QUALITY,
    maxWidth: maxW,
    maxHeight: maxH,
    everyNthFrame: 1,
  });

  const mark = (key, extra = undefined) => {
    const relSec = (performance.now() - t0Wall) / 1000;
    marks[key] = {
      sec: Number(relSec.toFixed(3)),
      frame: Math.round(relSec * OUT_FPS),
      ...(extra ? extra : {}),
    };
    console.log(`  [mark] ${clipName}.${key} @ ${relSec.toFixed(3)}s (f${Math.round(relSec * OUT_FPS)})`);
  };

  const waitUntil = async (targetRelSec) => {
    const remMs = targetRelSec * 1000 - (performance.now() - t0Wall);
    if (remMs > 4) await sleep(remMs);
  };

  await directorFn({ mark, waitUntil, getRelSec: () => (performance.now() - t0Wall) / 1000 });

  const remainMs = targetDurSec * 1000 - (performance.now() - t0Wall);
  if (remainMs > 20) await sleep(remainMs);

  recording = false;
  try {
    await cdp.send("Page.stopScreencast");
  } catch {
    // ignore
  }
  cdp.off("Page.screencastFrame", onFrame);

  if (!verifiedSize || verifiedSize.width !== maxW || verifiedSize.height !== maxH) {
    throw new Error(`${clipName} screencast resolution mismatch: ${JSON.stringify(verifiedSize)}, want ${maxW}x${maxH}`);
  }

  const totalOutFrames = Math.round(targetDurSec * OUT_FPS);
  rawFrames.sort((a, b) => a.relSec - b.relSec);

  let rawIdx = 0;
  for (let f = 0; f < totalOutFrames; f++) {
    const tTarget = f / OUT_FPS;
    while (rawIdx + 1 < rawFrames.length && rawFrames[rawIdx + 1].relSec <= tTarget + 0.008) {
      rawIdx++;
    }
    fs.writeFileSync(path.join(clipDir, `f${String(f + 1).padStart(3, "0")}.jpg`), rawFrames[rawIdx].buf);
  }

  console.log(
    `[ok] ${clipName}: ${verifiedSize.width}x${verifiedSize.height} VERIFIED | ${rawFrames.length} raw -> ${totalOutFrames}f @ 30fps`,
  );
  return {
    name: clipName,
    dir: `being-small-world/v8-clips-28k/${clipName}`,
    totalFrames: totalOutFrames,
    fps: OUT_FPS,
    durSec: targetDurSec,
    viewport: opts.viewport || VIEWPORT,
    pixelSize: verifiedSize,
    marks,
  };
}

async function main() {
  fs.mkdirSync(OUT_BASE, { recursive: true });
  const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || null;
  const runClip = (key) => !onlyArg || onlyArg === key;

  const browser = await chromium.launch({
    executablePath: BROWSER_EXE,
    headless: true,
    args: [
      "--force-device-scale-factor=2",
      "--window-size=3360,1890",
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

  const manifestPath = path.join(OUT_BASE, "manifest.json");
  const prevManifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    : { clips: {} };
  const manifest = {
    recordedAt: new Date().toISOString(),
    siteUrl: SITE_URL,
    viewport: VIEWPORT,
    dpr: DPR,
    pixelSize: { width: TARGET_W, height: TARGET_H },
    fps: OUT_FPS,
    clips: { ...(prevManifest.clips || {}) },
  };

  async function openFreshPage(urlPath = "/", vp = VIEWPORT, dpr = DPR) {
    const context = await browser.newContext({
      viewport: vp,
      deviceScaleFactor: dpr,
    });
    await context.addInitScript(INIT_SCRIPT);
    const p = await context.newPage();
    const cdp = await context.newCDPSession(p);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: dpr,
      mobile: false,
    });
    await p.goto(`${SITE_URL}${urlPath}`, { waitUntil: "networkidle", timeout: 45000 });
    await waitForImagesLoaded(p);
    await sleep(750);
    return { page: p, cdp, context };
  }

  // CLIP 1: /worlds — 开阔画廊视角 (1680x945@2x -> 2880x1620) + 精准踩 BGM 节拍轻触屏幕内可见三色 (01/02/03) + 丝滑下滚巡展全墙 (04..07) + 落点 04 号抽出黑胶轻点衔接下一幕！
  if (runClip("clip01")) {
    const VP1 = { width: 1680, height: 945 };
    const { page, cdp, context } = await openFreshPage("/worlds", VP1, 2.0);
    await sleep(650);
    const swatches = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll("button")).filter((b) => {
        const r = b.getBoundingClientRect();
        return r.y > 140 && r.y < 380 && r.width >= 20 && r.width <= 60 && r.height >= 14 && r.height <= 40;
      });
      return btns.map((b, i) => {
        const r = b.getBoundingClientRect();
        return {
          i,
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          compX: Number((((r.x + r.width / 2) / 1680) * 1920).toFixed(2)),
          compY: Number((((r.y + r.height / 2) / 945) * 1080).toFixed(2)),
          label: b.getAttribute("aria-label") || b.title || "",
        };
      });
    });
    console.log(`[info] clip01 (1680x945) found ${swatches.length} pigment swatches`, swatches.slice(0, 4));
    if (swatches.length < 4) throw new Error("Expected at least 4 pigment swatches on /worlds");

    curX = swatches[0].x - 78;
    curY = swatches[0].y + 58;
    await hideCursor(page);

    manifest.clips.clip01_pigment_gallery = await recordClip(
      page,
      cdp,
      "clip01_pigment_gallery",
      9.0,
      async ({ mark, waitUntil }) => {
        // 0.00s..0.60s：先静享开阔全景画墙（01/02/03 完整呈现 + 04/06 露出顶边）
        await waitUntil(0.60);
        await showCursorAt(page, swatches[0].x - 78, swatches[0].y + 58);

        // Beat 1 (目标视觉触发 clip 1.24s / comp 39.24s，预留 ~110ms 合成器缓冲)：自下方空白弧线轻触 01 号色块
        await waitUntil(0.76);
        await glideTo(page, swatches[0].x, swatches[0].y, 340, -18);
        mark("hover_sw01", { compX: swatches[0].compX, compY: swatches[0].compY });

        // Beat 2 (目标视觉触发 clip 2.89s / comp 40.89s)：留足 ~1.45s 欣赏 01 号暖琥珀亮起，随后 180ms 高速跨缝落点 02 号
        await waitUntil(2.58);
        await glideTo(page, swatches[1].x, swatches[1].y, 180, -5);
        mark("hover_sw02", { compX: swatches[1].compX, compY: swatches[1].compY });

        // Beat 3 (目标视觉触发 clip 3.90s / comp 41.90s)：从容停顿 ~0.80s 欣赏 02 号暮色阳台，再 180ms 落点 03 号晴空敞窗
        await waitUntil(3.60);
        await glideTo(page, swatches[2].x, swatches[2].y, 180, -5);
        mark("hover_sw03", { compX: swatches[2].compX, compY: swatches[2].compY });

        // 4.52s：光标优雅滑离色条并淡隐，全墙呼吸回满亮、零遮挡纯画廊巡展！
        await waitUntil(4.52);
        await glideTo(page, 210, 420, 220, 26);
        await hideCursor(page);
        mark("release_bar");

        // 4.82s..6.80s (1.98s 丝滑缓动下滚至 scrollY=805)：彻底藏掉顶部残行，04/05/06 居中 + 07 岸边油画与期号完整入镜！
        await waitUntil(4.82);
        mark("scroll_start");
        await page.evaluate(async () => {
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const targetY = Math.min(maxScroll, 805);
          const startY = window.scrollY;
          const dur = 1960;
          const t0 = performance.now();
          await new Promise((resolve) => {
            function step(now) {
              const u = Math.min(1, (now - t0) / dur);
              const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
              window.scrollTo(0, startY + (targetY - startY) * ease);
              if (u < 1) requestAnimationFrame(step);
              else resolve();
            }
            requestAnimationFrame(step);
          });
        });
        mark("scroll_end");

        // Beat 4 (目标视觉触发 clip 7.20s / comp 45.20s)：光标轻柔浮现并落向 04 号玻璃穹顶卡片（触发黑胶优雅滑出！）
        const card04 = await page.evaluate(() => {
          const el = document.querySelector("article a[href*='ep-04'], a[href*='ep-04']");
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            x: r.x + r.width * 0.52,
            y: r.y + r.height * 0.62,
            compX: Number((((r.x + r.width * 0.52) / 1680) * 1920).toFixed(2)),
            compY: Number((((r.y + r.height * 0.62) / 945) * 1080).toFixed(2)),
          };
        });
        if (card04) {
          await waitUntil(6.82);
          await showCursorAt(page, card04.x - 95, card04.y + 68);
          await glideTo(page, card04.x, card04.y, 260, -22);
          mark("hover_card04", { compX: card04.compX, compY: card04.compY });

          // 7.64s (comp 45.64s)：轻点金色涟漪直承 clip02 04 号暗房朗读页（不触发路由白屏跳闪）
          await waitUntil(7.64);
          await page.evaluate(([px, py]) => window.__v8CursorClickFx(px, py), [card04.x, card04.y]);
          mark("click_card04", { compX: card04.compX, compY: card04.compY });
        }
      },
      {
        viewport: VP1,
        maxWidth: TARGET_W,
        maxHeight: TARGET_H,
        expectShotWidth: VP1.width * 2,
        expectShotHeight: VP1.height * 2,
      },
    );
    await context.close();
  }

  // CLIP 2: /episode/ep-04-open-road-ahead — 暗房阅读页，新版油画笔刷高亮（transcript-brush-active）
  if (runClip("clip02")) {
    const { page, cdp, context } = await openFreshPage("/episode/ep-04-open-road-ahead");
    const playBtn = page.getByRole("button", { name: /播放朗读|听我读/ }).first();
    if (await playBtn.isVisible().catch(() => false)) {
      await playBtn.click();
      await sleep(700);
      await seekActiveAudio(page, 108.5);
      await waitForAudioAdvancing(page, 108.5, 22000);
      await seekActiveAudio(page, 108.5);
      await sleep(600);
    }
    await hideCursor(page);

    manifest.clips.clip02_brush_reading = await recordClip(page, cdp, "clip02_brush_reading", 9.5, async ({ mark }) => {
      mark("brush_reading_start");
      await sleep(8800);
      mark("brush_reading_end");
    });
    await context.close();
  }

  // CLIP 3: / — 首页暗房舞台（EP 07 印象派海面 + 点击黑胶旋转 + 厚涂呼吸光晕）
  if (runClip("clip03")) {
    const { page, cdp, context } = await openFreshPage("/");
    await page.waitForSelector('[data-testid="cinema-stage"]', { timeout: 20000 });
    await sleep(600);
    await showCursorAt(page, 640, 520);

    manifest.clips.clip03_vinyl_aura = await recordClip(page, cdp, "clip03_vinyl_aura", 9.0, async ({ mark }) => {
      await sleep(1100);
      const vinyl = page.locator('[data-testid="cinema-vinyl-trigger"]').first();
      const box = await vinyl.boundingBox();
      if (box) {
        const vx = box.x + box.width * 0.72;
        const vy = box.y + box.height * 0.5;
        await glideTo(page, vx, vy, 680, -32);
        await sleep(120);
        await page.evaluate(([px, py]) => window.__v8CursorClickFx(px, py), [vx, vy]);
        await page.mouse.click(vx, vy);
        mark("vinyl_clicked");
      }
      await sleep(360);
      await hideCursor(page);
      await sleep(6200);
      mark("vinyl_spin_end");
    });
    await context.close();
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\n[DONE] Saved V8 TRUE 2.8K manifest -> ${manifestPath}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
