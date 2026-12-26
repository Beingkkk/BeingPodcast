/**
 * Fast zero-copy 1080p keyframe verifier for BeingSmallWorldMV (reuses pre-built bundle slot).
 * Usage:
 *   node SourceCode/video/tools/video-pipeline/bundle_project.mjs --project BeingSmallWorldMV
 *   node SourceCode/video/Projects/BeingSmallWorldMV/tools/render_mv_stills.mjs [--comp Ep01PaintGenesisFull] [--out-dir .tmp/ep01-mv-stills]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import {
  BUNDLES_ROOT,
  SOURCE_ROOT,
  withBundleServeUrl,
} from "../../../tools/video-pipeline/bundle_project.mjs";

const require = createRequire(path.join(SOURCE_ROOT, "package.json"));
const { openBrowser, renderStill, selectComposition } = require("@remotion/renderer");

function readFlag(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const COMP_ID = readFlag("comp", "Ep01PaintGenesisFull");
const OUT_DIR = path.resolve(
  readFlag("out-dir", "F:/Developer/BeingPodcast/.tmp/ep01-paint-genesis-full/stills-check"),
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const TARGETS = [
  { frame: 118,  name: "01_open_write_00m03s.png",   label: "开场片名顺笔势书写瞬间" },
  { frame: 198,  name: "02_open_full_00m06s.png",    label: "开场完整定格（TIASAILE + Being 的世界 + 呼应配色片名 + 星璇）" },
  { frame: 465,  name: "03_verse1_00m15s.png",       label: "主歌 1A 暗夜粉笔起稿 × 设计 A 游移刻度" },
  { frame: 1542, name: "04_pause1_00m51s.png",       label: "Pause 1 暗夜蓝图完整端详" },
  { frame: 2595, name: "05_pause2_01m26s.png",       label: "Pause 2 暮色松节油底画完整端详" },
  { frame: 4725, name: "06_bridge_02m37s.png",       label: "桥段破晓绽放 × 设计 C 柔雾微尘与独白" },
  { frame: 5475, name: "07_bloom_03m02s.png",        label: "终段副歌 · 设计 D 踩弦绽放与居中双拍歌词" },
  { frame: 6320, name: "08_outro_gallery_03m30s.png", label: "尾奏暗房画廊微框 × 左微缩手书落款 × 右手写签名" },
  { frame: 6495, name: "09_loop_starry_03m36s.png",  label: "设计 E 归于星夜与 TIASAILE 闭环" },
];

const bundleDir = path.join(BUNDLES_ROOT, "BeingSmallWorldMV");
const BROWSER_EXE = path.join(
  SOURCE_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);

await withBundleServeUrl(bundleDir, { tag: "mv-stills-check" }, async ({ serveUrl }) => {
  const browser = await openBrowser("chrome", {
    browserExecutable: fs.existsSync(BROWSER_EXE) ? BROWSER_EXE : undefined,
  });
  try {
    const composition = await selectComposition({
      serveUrl,
      id: COMP_ID,
      puppeteerInstance: browser,
    });
    for (const item of TARGETS) {
      const outPath = path.join(OUT_DIR, item.name);
      const t0 = Date.now();
      await renderStill({
        composition,
        serveUrl,
        puppeteerInstance: browser,
        frame: item.frame,
        output: outPath,
        imageFormat: "png",
      });
      console.log(`[still] ${item.name} (f${item.frame}) -> ${((Date.now() - t0) / 1000).toFixed(2)}s | ${item.label}`);
    }
  } finally {
    await browser.close({ silent: false });
  }
});
