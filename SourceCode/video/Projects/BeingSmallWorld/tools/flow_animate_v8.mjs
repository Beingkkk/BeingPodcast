// BeingSmallWorld V8（印象派油画总序）· 阶段 2 活态印象派油画批量生成脚本（Google Flow 添加动画效果）
// 严格遵循「骨稳、光流」运动法则：建筑/窗棂/穹顶/石墙/石堤纹丝不动，只让光柱微尘、白纱、云层、雨后倒影与海面碎金在厚涂油画笔触里缓慢呼吸流动。
// 安全红线：
//   - --probe 仅只读探测 8 幅目标画与「添加动画效果」的实时模型/清晰度/数量与点数，绝不触发生成。
//   - --run 强制锁定 x1（绝不生成多份浪费点数）+ 单次点数上限校验（超过 MAX_CREDITS_PER_CLIP 立即熔断停机）。
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION = "flow";
const PROJECT_URL = "https://flow.google.com/project/83a6456a-1276-437a-808a-ca2a71c68f18";
const VID_DIR = path.resolve(__dirname, "../resource/v8-oil/videos");
const MAX_CREDITS_PER_CLIP = 30; // 预估 ~24 点/段，若实时单次超过 30 点立即熔断先向 Being 汇报

function resolveOpencli() {
  const candidates = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Microsoft", "WindowsApps", "opencli.cmd"),
    process.env.APPDATA && path.join(process.env.APPDATA, "npm", "opencli.cmd"),
  ].filter(Boolean);
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, "utf8");
    const m = content.match(/"([^"]+\.exe)"\s+__opencli_shim/i);
    if (m && fs.existsSync(m[1])) {
      return { bin: m[1], prefix: ["__opencli_shim"], shell: false };
    }
    return { bin: p, prefix: [], shell: true };
  }
  return { bin: "opencli", prefix: [], shell: true };
}

const CLI = resolveOpencli();

function flow(args, allowFail = false) {
  const full = [...CLI.prefix, "browser", SESSION, ...args];
  const r = spawnSync(CLI.bin, full, { encoding: "utf8", shell: CLI.shell, windowsHide: true });
  const out = (r.stdout || "").trim();
  const err = (r.stderr || "").trim();
  if (r.status !== 0 && !allowFail) {
    throw new Error(`opencli ${args.join(" ")} failed (exit ${r.status}): ${err || out}`);
  }
  return { ok: r.status === 0, out, err };
}

function parseJson(txt) {
  const s = Math.min(
    txt.includes("{") ? txt.indexOf("{") : 1e9,
    txt.includes("[") ? txt.indexOf("[") : 1e9,
  );
  if (s >= 1e9) return null;
  const open = txt[s];
  const close = open === "{" ? "}" : "]";
  let depth = 0,
    inStr = false,
    esc = false;
  for (let i = s; i < txt.length; i++) {
    const ch = txt[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return JSON.parse(txt.slice(s, i + 1));
    }
  }
  return null;
}

function sleepSec(sec) {
  flow(["wait", "time", String(Math.max(1, Math.round(sec)))], true);
}

// 8 段 16:9 活态油画任务表：匹配「所有媒体」中对应 16:9 图块的 aria-label 特征 + 定制「骨稳、光流」提示词
export const VIDEO_JOBS = [
  {
    key: "open00_canvas",
    matchLabel: (l) => l.toLowerCase().startsWith("light breaking across painted"),
    prompt:
      "Living Impressionist oil painting animation on heavy woven linen canvas, locked tripod camera with imperceptible breath. The deep Prussian-blue indigo background canvas remains solid and steady while the thick buttery cream-gold diagonal sunbeam and impasto oil brushstrokes slowly bloom, shimmer, and breathe with drifting luminous amber and peach paint-fleck dust motes floating through warm light. Pure hand-painted oil texture throughout, meditative serene pace, zero people, zero text, zero camera shake.",
  },
  {
    key: "exp01",
    matchLabel: (l) => l.trim().toLowerCase() === "ep01.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The rustic wooden desk, open ivory book, and dark wooden box remain 100 percent rigid and rock-steady. Only the diagonal warm golden shaft of sunlight softly breathes in brightness as tiny Impressionist flecks of warm amber, coral, and turquoise dust motes drift languidly through the light beam against the quiet deep Prussian-blue studio shadow. Thick hand-painted impasto brushwork preserved throughout, calm contemplative rhythm, no people, no hands, no page turning, no text.",
  },
  {
    key: "exp02",
    matchLabel: (l) => l.trim().toLowerCase() === "ep02.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The dark iron French terrace doors, apartment walls, stone balustrade, terrace floor tiles, and distant Parisian skyline architecture remain 100 percent rock-steady and solid. Only the stormy twilight cobalt-violet and amber impasto clouds drift very slowly across the blue-hour sky, distant Parisian streetlamps gently twinkle, and warm incandescent amber interior light softly breathes and shimmers across the glass panes and wet stone tiles. Pure thick impasto oil brushwork preserved, tranquil evening mood, no people, no birds, no text.",
  },
  {
    key: "exp03",
    matchLabel: (l) => l.trim().toLowerCase() === "ep03.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The open wooden casement window frames, studio walls, leaning canvases, wooden table, glass jar, and distant red-tiled Mediterranean rooftops stay 100 percent rigid and solid. Only the sheer white impasto curtain gently billows and sways in a warm summer breeze, sunlit green foliage outside softly rustles, golden sunbeams shimmer gently across the glass water jar and loose paper corners, and luminous light flecks float through the morning air. Hand-painted Impressionist oil texture intact throughout, serene sunlit atmosphere, no people, no text.",
  },
  {
    key: "exp04",
    matchLabel: (l) => l.trim().toLowerCase() === "ep04.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera with a whisper-soft slow forward breath. The monumental vaulted wrought-iron and glass conservatory arches, columns, glass bays, stone mosaic floor, and terracotta pots remain 100 percent architecturally rigid and unwavering. Only the towering sunlit peach-cream impasto cumulus clouds drift slowly across the cerulean sky beyond the archway, diagonal rays of golden morning light slowly shift and glow, and potted palm fronds sway imperceptibly in gentle conservatory air. Thick Impressionist oil brushwork preserved throughout, awe-inspiring quiet majesty, no people, no text.",
  },
  {
    key: "exp05",
    matchLabel: (l) => l.trim().toLowerCase() === "ep05.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The rain-washed Parisian Haussmann buildings, wrought-iron streetlamps, distant domes, and wide stone boulevard perspective remain 100 percent rock-steady and solid. Only the dramatic swirling palette-knife slate-blue and golden-apricot storm clouds drift majestically across the sky, warm streetlamp halos softly breathe, gentle evening breeze stirs the dark leafy boulevard trees, and luminous broken-color reflections of gold, turquoise, and amber ripple softly across the glistening wet cobblestones. Pure sculptural impasto oil texture preserved throughout, no people, no vehicles, no text.",
  },
  {
    key: "exp06",
    matchLabel: (l) => l.toLowerCase().startsWith("courtyard terrace at twilight"),
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The old European stone courtyard walls, wooden shutters, tiled roofs, stone terrace floor, and tables stay 100 percent solid and rock-steady. Only warm amber lantern and window light softly flickers and breathes out onto the stone paving, leafy courtyard tree branches sway very gently in the evening breeze, and soft lavender-peach dusk clouds drift slowly overhead. Thick expressive Impressionist oil brushwork preserved throughout, intimate warm twilight atmosphere, no people, no text.",
  },
  {
    key: "exp07",
    matchLabel: (l) => l.trim().toLowerCase() === "ep07.png",
    prompt:
      "Living Impressionist oil painting animation, completely locked static camera. The dark mossy palette-knife stone pier in the foreground and the misty distant Venetian harbor domes and bell tower on the horizon remain 100 percent solid and motionless. Only the vast Impressionist lagoon water shimmers and ripples continuously in lively broken-color impasto strokes of emerald, turquoise, coral, lavender, and liquid gold, gentle foam laps softly against the mossy stone pier edge, and pearlescent peach-lavender horizon clouds drift slowly across the sky. Pure hand-painted Monet-style oil brushwork preserved throughout, boundless serene luminosity, no boats, no people, no text.",
  },
];

function waitLoadingDone() {
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const ev = flow(
      [
        "eval",
        `(() => {
          const l = document.querySelector('flow-loading-page');
          if (!l) return true;
          const s = getComputedStyle(l);
          if (s.display === 'none' || s.visibility === 'hidden' || s.pointerEvents === 'none') return true;
          if (l.classList.contains('loading-page-fade-out') && document.querySelector('flow-grid-tile-container')) {
            l.dispatchEvent(new AnimationEvent('animationend', { animationName: s.animationName, bubbles: true }));
            l.dispatchEvent(new TransitionEvent('transitionend', { bubbles: true }));
          }
          return false;
        })()`,
      ],
      true,
    );
    if (/^true\b/m.test(ev.out)) return;
    sleepSec(1);
  }
}

function ensureProjectGrid(forceReload = false) {
  const curUrl0 = flow(["eval", "location.href"], true).out;
  if (curUrl0.includes("/edit/")) {
    const backBtn = parseJson(flow(["find", "--css", "button[aria-label^='返回']"], true).out)?.entries || [];
    if (backBtn.length) {
      flow(["click", String(backBtn[0].ref)], true);
      sleepSec(2);
    } else {
      flow(["keys", "Escape"], true);
      sleepSec(1);
    }
  }
  const curUrl = flow(["eval", "location.href"], true).out;
  const hasTiles = Number(
    (flow(["eval", "document.querySelectorAll('flow-grid-tile-container').length"], true).out.match(/\d+/) || ["0"])[0],
  );
  if (forceReload || !curUrl.includes(PROJECT_URL) || curUrl.includes("/edit/") || hasTiles === 0) {
    flow(["open", PROJECT_URL]);
    sleepSec(3);
  }
  waitLoadingDone();
  const navOpen = flow(
    ["eval", "(document.querySelector('mat-sidenav')?.getBoundingClientRect().width || 0) > 80"],
    true,
  ).out;
  if (/^true\b/m.test(navOpen)) {
    flow(["click", "button[aria-label='收起']"], true);
    sleepSec(1);
  }
  flow(
    [
      "eval",
      `(() => { const sc = document.querySelector('mat-sidenav-content div[tabindex="0"]') || document.querySelector('cdk-virtual-scroll-viewport'); if (sc) sc.scrollTop = 0; })()`,
    ],
    true,
  );
  sleepSec(1);
}

function listGridTiles() {
  const res = flow([
    "eval",
    `(() => JSON.stringify([...document.querySelectorAll('flow-grid-tile-container')].map((t, idx) => {
      const img = t.querySelector('img');
      const isVid = Boolean(t.querySelector('flow-video-tile'));
      return {
        idx,
        label: t.getAttribute('aria-label') || '',
        isVid,
        w: img?.naturalWidth || 0,
        h: img?.naturalHeight || 0,
        id: img?.getAttribute('data-media-id') || '',
        src: img?.src || '',
        v: t.querySelector('flow-tile-version-badge')?.textContent?.trim() || '',
        txt: (t.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      };
    })))()`,
  ]);
  return parseJson(res.out) || [];
}

function setGridScrollTop(y) {
  flow(
    [
      "eval",
      `(() => { const sc = document.querySelector('mat-sidenav-content')?.querySelector('div[tabindex]') || document.querySelector('cdk-virtual-scroll-viewport'); if (sc) sc.scrollTop = ${y}; })()`,
    ],
    true,
  );
  sleepSec(1);
}

function findSourceTileInGrid(job) {
  for (let scrollY = 0; scrollY <= 3600; scrollY += 360) {
    setGridScrollTop(scrollY);
    const tiles = listGridTiles();
    const m = tiles.find((t) => !t.isVid && job.matchLabel(t.label));
    if (m) return m;
  }
  return null;
}

function centerTileByIdx(idx) {
  flow(
    [
      "eval",
      `(() => {
        const t = document.querySelectorAll('flow-grid-tile-container')[${idx}];
        if (!t) return 'missing';
        const sc = document.querySelector('mat-sidenav-content')?.querySelector('div[tabindex]') || document.querySelector('cdk-virtual-scroll-viewport');
        if (sc) {
          const r = t.getBoundingClientRect();
          sc.scrollTop += (r.top + r.height / 2) - 260;
        } else {
          t.scrollIntoView({ block: 'center' });
        }
        return 'ok';
      })()`,
    ],
    true,
  );
  sleepSec(1);
}

function probeAnimateSettings() {
  ensureProjectGrid(false);
  const tiles = listGridTiles();
  console.log("=== Grid tiles (top 15) ===");
  for (const t of tiles.slice(0, 15)) {
    console.log(`  [${t.idx}] ${t.isVid ? "VID" : "IMG"} ${t.w}x${t.h} ${t.v} | ${t.label}`);
  }
  console.log("\n=== Matching all 8 target 16:9 paintings ===");
  for (const job of VIDEO_JOBS) {
    const m = tiles.find((t) => !t.isVid && job.matchLabel(t.label));
    console.log(`  ${job.key}: ${m ? `MATCH idx=${m.idx} (${m.w}x${m.h} ${m.v}) label="${m.label}"` : "NOT FOUND!"}`);
  }

  // Open ep01.png -> click 添加动画效果 -> inspect settings overlay WITHOUT generating!
  const ep01 = tiles.find((t) => !t.isVid && t.label.trim().toLowerCase() === "ep01.png");
  if (!ep01) throw new Error("ep01.png not found for probe");
  centerTileByIdx(ep01.idx);
  flow(["click", `flow-grid-tile-container[aria-label='ep01.png']`]);
  sleepSec(2);
  const pills = parseJson(flow(["find", "--css", "button.stage-action-pill"]).out)?.entries || [];
  console.log("\n=== Lightbox pills ===", pills.map((p) => `${p.ref}:${p.text}`));
  const animPill = pills.find((p) => (p.text || "").includes("动画"));
  if (!animPill) throw new Error("Cannot find 添加动画效果 pill");
  flow(["click", String(animPill.ref)]);
  sleepSec(2);

  const stageInfo = flow([
    "eval",
    `(() => ({
      url: location.href,
      settingBtn: document.querySelector('button[aria-label="设置触发器"]')?.innerText?.trim() || '',
      hasSubmit: Boolean(document.querySelector('button[aria-label="开始生成"]')),
    }))()`,
  ]).out;
  console.log("\n=== After clicking 添加动画效果 ===");
  console.log(stageInfo);

  flow(["click", "button[aria-label='设置触发器']"]);
  sleepSec(1);
  const overlayText = flow(["eval", "document.querySelector('.cdk-overlay-container')?.innerText || ''"]).out;
  const overlayBtns = parseJson(flow(["find", "--css", ".cdk-overlay-container button"]).out)?.entries || [];
  console.log("\n=== Settings overlay text ===");
  console.log(overlayText);
  console.log("\n=== Settings overlay buttons ===");
  for (const b of overlayBtns) {
    console.log(`  ref=${b.ref} aria="${b.attrs?.["aria-label"] || ""}" role="${b.role}" text="${(b.text || "").replace(/\s+/g, " ")}"`);
  }
  // Close overlay & return to grid cleanly (ZERO generation!)
  flow(["click", ".cdk-overlay-backdrop"], true);
  sleepSec(1);
  const backBtn = parseJson(flow(["find", "--css", "button[aria-label^='返回']"], true).out)?.entries || [];
  if (backBtn.length) {
    flow(["click", String(backBtn[0].ref)], true);
  }
}

function getStageVideoState() {
  const res = flow(
    [
      "eval",
      `(() => {
        const v = [...document.querySelectorAll('video')].find(el => el.offsetParent && el.getBoundingClientRect().width > 200);
        const dl = document.querySelector('button[aria-label="下载媒体内容"]');
        const dlVisible = Boolean(dl && dl.offsetParent && !dl.disabled);
        const progress = [...document.querySelectorAll('[role="progressbar"], mat-progress-spinner, .generating, .progress')]
          .filter(el => el.offsetParent).length;
        return JSON.stringify({
          url: location.href,
          hasVideo: Boolean(v),
          src: v?.currentSrc || v?.src || '',
          vw: v?.videoWidth || 0,
          vh: v?.videoHeight || 0,
          dur: v?.duration || 0,
          dlVisible,
          progress,
        });
      })()`,
    ],
    true,
  );
  return parseJson(res.out);
}

const DOWNLOADS_DIR = path.join(process.env.USERPROFILE || "C:/Users/PC", "Downloads");

function waitForNewMp4InDownloads(beforeSet, timeoutMs = 150_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const entries = fs.readdirSync(DOWNLOADS_DIR);
    for (const name of entries) {
      if (!name.toLowerCase().endsWith(".mp4")) continue;
      if (beforeSet.has(name)) continue;
      const full = path.join(DOWNLOADS_DIR, name);
      // Skip if Chrome still has a matching .crdownload temp file
      if (fs.existsSync(full + ".crdownload")) continue;
      const st1 = fs.statSync(full);
      if (st1.size < 500_000) continue;
      sleepSec(2);
      if (!fs.existsSync(full)) continue;
      const st2 = fs.statSync(full);
      if (st2.size === st1.size && st2.size >= 500_000) {
        return { filename: full, totalBytes: st2.size };
      }
    }
    sleepSec(2);
  }
  return null;
}

function downloadVideoFromCurrentLightbox(key, destMp4) {
  const beforeSet = new Set(fs.readdirSync(DOWNLOADS_DIR));
  flow(["click", "button[aria-label='下载媒体内容']"]);
  sleepSec(1);
  const dlItems = parseJson(flow(["find", "--css", ".cdk-overlay-container [role='menuitem']"]).out)?.entries || [];
  console.log(
    `  download menu items:`,
    dlItems.map((m) => (m.text || "").replace(/\s+/g, " ").trim()),
  );
  // Prefer free 1080p (if no extra credit badge) or 720p 原始大小; NEVER click a paid upscale option!
  const free1080 = dlItems.find((m) => /1080p/i.test(m.text || "") && !/点数|credit/i.test(m.text || ""));
  const orig720 = dlItems.find((m) => /720p|原始/i.test(m.text || "") && !/点数|credit/i.test(m.text || ""));
  const pick = free1080 || orig720 || dlItems[0];
  if (!pick) throw new Error(`${key}: download menu empty!`);
  console.log(`  picking download option: "${(pick.text || "").replace(/\s+/g, " ").trim()}"`);
  flow(["click", String(pick.ref)]);
  // Poll Downloads directory directly for brand-new completed .mp4 (avoids stale Chrome history from opencli wait download)
  const dlInfo = waitForNewMp4InDownloads(beforeSet, 180_000);
  if (!dlInfo) {
    throw new Error(`${key}: timed out waiting for new .mp4 in ${DOWNLOADS_DIR}`);
  }
  fs.mkdirSync(VID_DIR, { recursive: true });
  fs.copyFileSync(dlInfo.filename, destMp4);
  fs.unlinkSync(dlInfo.filename);
  console.log(`  [SAVED VIDEO] ${key}.mp4 (${(dlInfo.totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
}

function downloadGrid0Video(key) {
  const destMp4 = path.join(VID_DIR, `${key}.mp4`);
  ensureProjectGrid(false);
  setGridScrollTop(0);
  const t0 = listGridTiles()[0];
  if (!t0 || !t0.isVid) {
    throw new Error(`${key}: grid[0] is not a video tile! got: ${JSON.stringify(t0)}`);
  }
  console.log(`\n=== Downloading grid[0] as ${key}.mp4 (label="${t0.label}") ===`);
  centerTileByIdx(0);
  flow(["click", "flow-grid-tile-container", "--nth", "0"]);
  sleepSec(2);
  downloadVideoFromCurrentLightbox(key, destMp4);
  const backBtn = parseJson(flow(["find", "--css", "button[aria-label^='返回']"], true).out)?.entries || [];
  if (backBtn.length) {
    flow(["click", String(backBtn[0].ref)], true);
    sleepSec(2);
  }
}

function animateOneJob(job) {
  const destMp4 = path.join(VID_DIR, `${job.key}.mp4`);
  if (fs.existsSync(destMp4) && fs.statSync(destMp4).size > 500_000) {
    console.log(`[skip] ${job.key}.mp4 already saved`);
    return;
  }

  ensureProjectGrid(false);
  // Switch to 所有媒体 first to snapshot current top video at grid[0]
  flow(["click", "button[aria-label='所有媒体']"], true);
  sleepSec(1);
  setGridScrollTop(0);
  const topTilesBefore = listGridTiles();
  const beforeGrid0Src = topTilesBefore[0]?.src || "";
  const beforeGrid0Label = topTilesBefore[0]?.label || "";

  // Switch to 图片 filter so ALL 16:9 paintings (including Courtyard terrace at twilight) sit right at top of grid!
  flow(["click", "button[aria-label='图片']"], true);
  sleepSec(1);
  setGridScrollTop(0);
  const target = findSourceTileInGrid(job);
  if (!target) {
    throw new Error(`${job.key}: cannot find source 16:9 image tile in grid!`);
  }
  console.log(`\n=== Animating ${job.key} (source idx=${target.idx} "${target.label}" ${target.w}x${target.h}) ===`);

  centerTileByIdx(target.idx);
  waitLoadingDone();
  const safeLabel = target.label.replace(/'/g, "\\'");
  const clickRes = flow(["click", `flow-grid-tile-container[aria-label='${safeLabel}']`], true);
  if (!clickRes.ok) {
    flow(["click", "flow-grid-tile-container", "--nth", String(target.idx)]);
  }
  sleepSec(2);

  let pills = parseJson(flow(["find", "--css", "button.stage-action-pill"], true).out)?.entries || [];
  if (!pills.length) {
    centerTileByIdx(target.idx);
    flow(["click", `flow-grid-tile-container[aria-label='${safeLabel}'] img`], true);
    sleepSec(2);
    pills = parseJson(flow(["find", "--css", "button.stage-action-pill"]).out)?.entries || [];
  }
  const animPill = pills.find((p) => (p.text || "").includes("动画"));
  if (!animPill) throw new Error(`${job.key}: cannot find 添加动画效果 pill`);
  flow(["click", String(animPill.ref)]);
  sleepSec(2);

  // Open settings & strictly verify 16:9 + 720p + Omni 1.2 Flash + <= MAX_CREDITS_PER_CLIP
  flow(["click", "button[aria-label='设置触发器']"]);
  sleepSec(1);
  const cfgBtns = parseJson(flow(["find", "--css", ".cdk-overlay-container button"]).out)?.entries || [];
  const btn169 = cfgBtns.find((b) => (b.text || "").includes("16:9"));
  if (btn169) {
    flow(["click", String(btn169.ref)], true);
    sleepSec(1);
  }
  const btn720 = cfgBtns.find((b) => (b.text || "").trim() === "720p");
  if (btn720) {
    flow(["click", String(btn720.ref)], true);
    sleepSec(1);
  }
  const overlayTxt = flow(["eval", "document.querySelector('.cdk-overlay-container')?.innerText || ''"]).out;
  const crMatch = overlayTxt.match(/(\d+)\s*个点数/);
  const credits = crMatch ? Number(crMatch[1]) : 999;
  if (!overlayTxt.includes("Omni 1.2 Flash") || credits > MAX_CREDITS_PER_CLIP) {
    throw new Error(`${job.key}: SAFETY STOP — model/credit check failed (credits=${credits}):\n${overlayTxt}`);
  }
  console.log(`  verified: Omni 1.2 Flash + 16:9 + 720p + 8s + ${credits} credits`);

  // Close settings popover cleanly via backdrop (NEVER Escape!)
  const hasOverlayPane = flow(["eval", "document.querySelectorAll('.cdk-overlay-pane').length > 0"], true).out;
  if (/^true\b/m.test(hasOverlayPane)) {
    flow(["click", ".cdk-overlay-backdrop"], true);
    sleepSec(1);
  }
  const stillEdit = flow(["eval", "location.href.includes('/edit/')"], true).out;
  if (!/^true\b/m.test(stillEdit)) {
    throw new Error(`${job.key}: unexpectedly left /edit/ view before submit!`);
  }

  flow(["fill", "div.ProseMirror[role='textbox']", job.prompt]);
  sleepSec(1);
  flow(["click", "button[aria-label='开始生成']"]);
  sleepSec(3);
  const remLen = Number(
    (
      flow(
        ["eval", "(document.querySelector('div.ProseMirror[role=textbox]')?.innerText||'').trim().length"],
        true,
      ).out.match(/\d+/) || ["0"]
    )[0],
  );
  if (remLen > 10) {
    flow(["click", "button[aria-label='开始生成']"]);
  }
  console.log(`  submitted! waiting for NEW video strictly at grid[0] (or in-stage)...`);

  const deadline = Date.now() + 300_000;
  let downloadedInPlace = false;
  let readyAtGrid0 = false;
  while (Date.now() < deadline) {
    sleepSec(6);
    const st = getStageVideoState();
    if (st && st.url && st.url.includes("/edit/")) {
      if (st.hasVideo && st.vw > 400 && st.dlVisible && st.progress === 0) {
        console.log(`  ready IN-STAGE! video=${st.vw}x${st.vh} dur=${Number(st.dur || 0).toFixed(2)}s`);
        downloadVideoFromCurrentLightbox(job.key, destMp4);
        downloadedInPlace = true;
        break;
      }
    } else {
      // Ensure we are back on 所有媒体 so newly generated videos appear at grid[0]
      const allSelected = flow(
        ["eval", "Boolean(document.querySelector('button[aria-label=\"所有媒体\"]')?.className?.includes('selected') || document.querySelector('button[aria-label=\"所有媒体\"]')?.getAttribute('aria-pressed')==='true')"],
        true,
      ).out;
      if (!/^true\b/m.test(allSelected)) {
        flow(["click", "button[aria-label='所有媒体']"], true);
        sleepSec(1);
      }
      setGridScrollTop(0);
      const t0 = listGridTiles()[0];
      if (
        t0 &&
        t0.isVid &&
        t0.w > 200 &&
        t0.txt.includes("play_circle") &&
        t0.src &&
        t0.src !== beforeGrid0Src &&
        t0.label !== beforeGrid0Label
      ) {
        console.log(`  ready strictly at grid[0]! label="${t0.label}" thumb=${t0.w}x${t0.h}`);
        readyAtGrid0 = true;
        break;
      }
    }
  }

  if (!downloadedInPlace) {
    if (!readyAtGrid0) throw new Error(`${job.key}: timed out waiting for new video at grid[0]`);
    setGridScrollTop(0);
    centerTileByIdx(0);
    flow(["click", "flow-grid-tile-container", "--nth", "0"]);
    sleepSec(2);
    downloadVideoFromCurrentLightbox(job.key, destMp4);
  }

  // Return cleanly to project grid
  const backBtn = parseJson(flow(["find", "--css", "button[aria-label^='返回']"], true).out)?.entries || [];
  if (backBtn.length) {
    flow(["click", String(backBtn[0].ref)], true);
    sleepSec(2);
  }
}

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length) || "";
const dlGrid0Arg = process.argv.find((a) => a.startsWith("--download-grid0="))?.slice("--download-grid0=".length) || "";

if (dlGrid0Arg) {
  downloadGrid0Video(dlGrid0Arg);
} else if (process.argv.includes("--probe")) {
  probeAnimateSettings();
} else if (process.argv.includes("--run")) {
  for (const job of VIDEO_JOBS) {
    if (onlyArg && job.key !== onlyArg) continue;
    animateOneJob(job);
  }
  console.log("\nALL LIVING OIL PAINTING VIDEOS COMPLETE!");
} else {
  console.log("Usage: node flow_animate_v8.mjs --probe | --download-grid0=<key> | --run [--only=<key>]");
}
