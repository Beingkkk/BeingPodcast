// 批量将用户拖入 Flow「所有媒体」的 6 张 1:1 印象派油画无损延展为 2K 16:9 (0 点数 Nano Banana 3)
// 自动在项目网格识别新上传的 1:1 图片（通过预览图与本地原画指纹或标题对齐），零人工干预完成全部延展与 2K 落盘。
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const SESSION = "flow";
const PROJECT_URL = "https://flow.google.com/project/83a6456a-1276-437a-808a-ca2a71c68f18";
const RES_DIR = path.resolve(__dirname, "../resource/v8-oil/images");
const PUB_DIR = path.join(VIDEO_ROOT, "public/being-small-world/v8-oil/images");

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

export const PROMPTS = {
  exp01:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, rustic wooden desk, small open ivory book, dark wooden box, diagonal warm cream-gold shaft of sunlight with broken coral and turquoise light flecks, and deep swirling Prussian-teal and slate-violet impasto background 100 percent unchanged. Only naturally expand the left and right margins with matching heavy woven linen canvas, bold turbulent Prussian-blue and charcoal-indigo hog-bristle strokes, and warm wooden table edges fading naturally into quiet studio shadow. No new objects, no people, no frames, no borders, no text, no watermark.",
  exp02:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, open dark-bronze French glass terrace doors, glowing incandescent amber interior spilling onto the stone terrace tiles, balustrade, blue-hour Parisian city skyline with warm glowing streetlamps, and stormy indigo-violet impasto clouds with amber horizon strip 100 percent unchanged. Only naturally expand the left margin with deeper warm glowing interior wall and doorway reflections, and expand the right margin with continuing twilight Parisian rooftops, distant glowing avenue lights, stone balcony rail, and textured twilight clouds in identical thick impasto brushwork and woven linen texture. No people, no frames, no borders, no text, no watermark.",
  exp03:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, sunlit open wooden casement window, billowing sheer white curtain, diagonal golden sunbeams, rustic wooden painter table with loose sketching papers, glowing glass jar of water, colorful paint dabs, and Mediterranean red-tiled rooftops with sunlit foliage outside 100 percent unchanged. Only naturally expand the left margin with matching Impressionist sunlit studio wall, leaning canvas frames catching dappled light, and expand the right margin with continuing warm painted studio wall, window woodwork, sunlit leaves, and rustic table edge in identical thick impasto bristle brushwork and coarse linen weave. No people, no frames, no borders, no text, no watermark.",
  exp04:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, monumental vaulted wrought-iron and glass conservatory archway, towering sunlit peach-cream cumulus clouds against cerulean sky, diagonal rays of morning sunlight, lush potted palms, and broken-color mosaic stone floor 100 percent unchanged. Only naturally expand the left and right margins with symmetrical continuing iron-and-glass side arcades, sunlit conservatory glass bays, potted tropical greenery, and warm luminous dappled stone flooring in identical bold impasto brushwork and linen canvas weave. No people, no frames, no borders, no text, no watermark.",
  exp05:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, wide rain-slicked Parisian boulevard, towering slate-blue and charcoal storm clouds parting on the left to reveal warm golden-apricot evening light, glowing streetlamps lining leafy trees, distant domes, and shimmering wet cobblestone reflections 100 percent unchanged. Only naturally expand the left and right margins with continuing rain-washed Haussmann tree-lined avenues, glowing warm streetlamps, sweeping palette-knife storm-and-gold sky, and glistening broken-color wet stone reflections in identical thick sculptural impasto oil brushwork. No people, no vehicles, no frames, no borders, no text, no watermark.",
  exp07:
    "Seamlessly extend this exact Impressionist oil painting horizontally to wide 16:9 format. Keep the entire original central 1:1 composition, dark mossy palette-knife stone pier jutting from lower-left into the vast lagoon, shimmering emerald, turquoise, coral, lavender, and liquid gold water reflections, misty distant Venetian harbor domes and bell tower on the horizon, and pearlescent apricot-lavender sweeping clouds 100 percent unchanged. Only naturally expand the left and right margins with continuing open luminous Impressionist lagoon water ripples, distant misty sunlit coastline, soft lavender-peach horizon sky, and textured dark wet stone edge on the far lower-left in identical thick impasto brushwork and woven linen texture. No boats, no people, no frames, no borders, no text, no watermark.",
};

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
  // Only collapse left nav rail if mat-sidenav is actually open (width > 80)
  const navOpen = flow(
    ["eval", "(document.querySelector('mat-sidenav')?.getBoundingClientRect().width || 0) > 80"],
    true,
  ).out;
  if (/^true\b/m.test(navOpen)) {
    flow(["click", "button[aria-label='收起']"], true);
    sleepSec(1);
  }
  // Scroll back near top so all 6 uploaded tiles are mounted in virtual scroll viewport
  flow(
    [
      "eval",
      `(() => { const sc = document.querySelector('mat-sidenav-content div[tabindex="0"]') || document.querySelector('cdk-virtual-scroll-viewport'); if (sc) sc.scrollTop = 0; })()`,
    ],
    true,
  );
  sleepSec(1);
}

function centerTileInClearZone(selectorExpr) {
  flow(
    [
      "eval",
      `(() => {
        const t = ${selectorExpr};
        if (!t) return 'missing';
        const sc = document.querySelector('mat-sidenav-content div[tabindex="0"]') || document.querySelector('cdk-virtual-scroll-viewport');
        if (sc) {
          const r = t.getBoundingClientRect();
          const targetCenterY = 260;
          sc.scrollTop += (r.top + r.height / 2) - targetCenterY;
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

function listGridTiles() {
  const res = flow([
    "eval",
    `(() => JSON.stringify([...document.querySelectorAll('flow-grid-tile-container')].map((t, idx) => {
      const img = t.querySelector('img');
      return {
        idx,
        label: t.getAttribute('aria-label') || '',
        w: img?.naturalWidth || 0,
        h: img?.naturalHeight || 0,
        id: img?.getAttribute('data-media-id') || '',
      };
    })))()`,
  ]);
  return parseJson(res.out) || [];
}

function getEditStageImage() {
  const res = flow(
    [
      "eval",
      `(() => {
        const imgs = [...document.querySelectorAll('img')]
          .filter(i => i.offsetParent && i.getBoundingClientRect().width > 240 && !i.className.includes('thumbnail'))
          .sort((a,b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height));
        const main = imgs[0];
        const versions = document.querySelectorAll('button.thumbnail-button, [class*="version"]').length;
        return JSON.stringify({
          url: location.href,
          src: main?.src || '',
          w: main?.naturalWidth || 0,
          h: main?.naturalHeight || 0,
          dlVisible: Boolean(document.querySelector('button[aria-label="下载媒体内容"]')?.offsetParent),
          versions,
        });
      })()`,
    ],
    true,
  );
  return parseJson(res.out);
}

function downloadFromCurrentLightbox(epKey, destRes, destPub) {
  flow(["click", "button[aria-label='下载媒体内容']"]);
  sleepSec(1);
  const dlItems = parseJson(flow(["find", "--css", ".cdk-overlay-container [role='menuitem']"]).out)?.entries || [];
  const item2k = dlItems.find((m) => (m.text || "").includes("2K")) || dlItems[0];
  flow(["click", String(item2k.ref)]);
  const dlRes = flow(["wait", "download", "--timeout", "45000"]);
  const dlInfo = parseJson(dlRes.out);
  if (!dlInfo?.downloaded || !dlInfo?.filename) {
    throw new Error(`${epKey}: download failed: ${dlRes.out}`);
  }
  fs.mkdirSync(RES_DIR, { recursive: true });
  fs.mkdirSync(PUB_DIR, { recursive: true });
  fs.copyFileSync(dlInfo.filename, destRes);
  fs.copyFileSync(dlInfo.filename, destPub);
  fs.unlinkSync(dlInfo.filename);
  console.log(`  [SAVED] ${epKey}.jpg (${dlInfo.totalBytes} bytes)`);
}

function outpaintByTileIdx(epKey, fileLabel, beforeTileId, beforeFirstId) {
  const destRes = path.join(RES_DIR, `${epKey}.jpg`);
  const destPub = path.join(PUB_DIR, `${epKey}.jpg`);
  if (fs.existsSync(destRes) && fs.statSync(destRes).size > 500_000) {
    console.log(`[skip] ${epKey} already saved`);
    return;
  }
  console.log(`\n=== Outpainting ${epKey} (${fileLabel}) ===`);
  const tileCss = `flow-grid-tile-container[aria-label='${fileLabel}']`;
  centerTileInClearZone(`document.querySelector("${tileCss}")`);
  waitLoadingDone();

  flow(["click", tileCss]);
  sleepSec(2);
  let pills = parseJson(flow(["find", "--css", "button.stage-action-pill"], true).out)?.entries || [];
  if (!pills.length) {
    centerTileInClearZone(`document.querySelector("${tileCss}")`);
    flow(["click", `${tileCss} img`]);
    sleepSec(2);
    pills = parseJson(flow(["find", "--css", "button.stage-action-pill"]).out)?.entries || [];
  }
  const editPill = pills.find((p) => (p.text || "").includes("修改"));
  if (!editPill) throw new Error(`${epKey}: cannot find edit修改 pill`);
  flow(["click", String(editPill.ref)]);
  sleepSec(1);

  const beforeStage = getEditStageImage();
  console.log(`  entered edit stage: ${beforeStage?.w}x${beforeStage?.h}`);

  flow(["click", "button[aria-label='设置触发器']"]);
  sleepSec(1);
  const cfgBtns = parseJson(flow(["find", "--css", ".cdk-overlay-container button"]).out)?.entries || [];
  const btn2k = cfgBtns.find((b) => (b.text || "").trim() === "2K");
  if (btn2k) {
    flow(["click", String(btn2k.ref)]);
    sleepSec(1);
  }
  flow(["click", ".cdk-overlay-container button[aria-label^='宽高比']"]);
  sleepSec(1);
  const ratioItems =
    parseJson(flow(["find", "--css", ".cdk-overlay-container button[role='menuitemradio']"]).out)?.entries || [];
  const r169 = ratioItems.find((b) => (b.text || "").includes("16:9"));
  if (!r169) throw new Error(`${epKey}: cannot find 16:9 option`);
  flow(["click", String(r169.ref)]);
  sleepSec(1);

  const overlayTxt = flow(["eval", "document.querySelector('.cdk-overlay-container')?.innerText || ''"]).out;
  if (!overlayTxt.includes("0 个点数")) {
    throw new Error(`${epKey}: SAFETY STOP — expected 0 credits, saw:\n${overlayTxt}`);
  }
  console.log(`  verified: 16:9 + 2K + 0 credits`);

  // NEVER press Escape inside /edit/ (Escape exits the lightbox back to grid chat!).
  // Instead close the settings popover by toggling 设置触发器 or clicking backdrop cleanly.
  const hasOverlayPane = flow(["eval", "document.querySelectorAll('.cdk-overlay-pane').length > 0"], true).out;
  if (/^true\b/m.test(hasOverlayPane)) {
    flow(["click", ".cdk-overlay-backdrop"], true);
    sleepSec(1);
  }
  const stillEdit = flow(["eval", "location.href.includes('/edit/')"], true).out;
  if (!/^true\b/m.test(stillEdit)) {
    throw new Error(`${epKey}: unexpectedly left /edit/ view before submit!`);
  }

  flow(["fill", "div.ProseMirror[role='textbox']", PROMPTS[epKey]]);
  sleepSec(1);
  flow(["click", "button[aria-label='开始生成']"]);
  sleepSec(2);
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
  console.log(`  submitted directly in /edit/! waiting for 16:9 result...`);

  const deadline = Date.now() + 180_000;
  let downloadedInPlace = false;
  let foundIdx = -1;
  let foundLabel = "";
  while (Date.now() < deadline) {
    sleepSec(4);
    const curUrl = flow(["eval", "location.href"], true).out;
    if (curUrl.includes("/edit/")) {
      const st = getEditStageImage();
      if (st && st.src && st.src !== beforeStage?.src && st.w > 900 && st.w > st.h && st.dlVisible) {
        console.log(`  ready IN-STAGE! preview=${st.w}x${st.h}`);
        downloadFromCurrentLightbox(epKey, destRes, destPub);
        downloadedInPlace = true;
        break;
      }
    } else {
      const tilesNow = listGridTiles();
      const updatedSame = tilesNow.find(
        (t) =>
          (t.label || "").trim().toLowerCase() === fileLabel &&
          t.id &&
          t.id !== beforeTileId &&
          t.w > 900 &&
          t.w > t.h,
      );
      if (updatedSame) {
        foundIdx = updatedSame.idx;
        foundLabel = updatedSame.label;
        console.log(`  ready in grid (label match at grid[${foundIdx}])! preview=${updatedSame.w}x${updatedSame.h}`);
        break;
      }
      const first = tilesNow[0];
      if (first && first.id && first.id !== beforeFirstId && first.w > 900 && first.w > first.h) {
        foundIdx = 0;
        foundLabel = first.label;
        console.log(`  ready at grid[0]! preview=${first.w}x${first.h} label=${first.label}`);
        break;
      }
    }
  }

  if (!downloadedInPlace) {
    if (foundIdx < 0) throw new Error(`${epKey}: timed out waiting for outpaint`);
    if (foundLabel) {
      const dlCss = `flow-grid-tile-container[aria-label='${foundLabel}']`;
      centerTileInClearZone(`document.querySelector("${dlCss}")`);
      flow(["click", dlCss]);
    } else {
      centerTileInClearZone(`document.querySelectorAll('flow-grid-tile-container')[${foundIdx}]`);
      flow(["click", "flow-grid-tile-container", "--nth", String(foundIdx)]);
    }
    sleepSec(2);
    downloadFromCurrentLightbox(epKey, destRes, destPub);
  }

  // Return cleanly to project grid via back button
  const backBtn = parseJson(flow(["find", "--css", "button[aria-label^='返回']"], true).out)?.entries || [];
  if (backBtn.length) {
    flow(["click", String(backBtn[0].ref)], true);
    sleepSec(2);
  }
}

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length) || "";

if (process.argv.includes("--scan")) {
  ensureProjectGrid();
  console.log(JSON.stringify(listGridTiles(), null, 2));
} else if (process.argv.includes("--run")) {
  for (const [epKey, fileLabel] of [
    ["exp01", "ep01.png"],
    ["exp02", "ep02.png"],
    ["exp03", "ep03.png"],
    ["exp04", "ep04.png"],
    ["exp05", "ep05.png"],
    ["exp07", "ep07.png"],
  ]) {
    if (onlyArg && epKey !== onlyArg) continue;
    const destRes = path.join(RES_DIR, `${epKey}.jpg`);
    if (fs.existsSync(destRes) && fs.statSync(destRes).size > 500_000) {
      console.log(`[skip] ${epKey} already exists`);
      continue;
    }
    ensureProjectGrid(false);
    const tiles = listGridTiles();
    const beforeFirstId = tiles[0]?.id || "";
    const match = tiles.find((t) => (t.label || "").trim().toLowerCase() === fileLabel);
    if (!match) {
      console.log(`[warn] could not find ${fileLabel} in grid:`, tiles.map((t) => `${t.idx}:${t.label}(${t.w}x${t.h})`));
      continue;
    }
    outpaintByTileIdx(epKey, fileLabel, match.id, beforeFirstId);
  }
  console.log("\nBATCH OUTPAINT COMPLETE!");
}
