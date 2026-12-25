// 批量抽取 BeingSmallWorldEP03Vertical（9:16 竖屏视频号预告版 · 2328f）全片关键帧用于逐张目检
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { withBundleServeUrl, withZeroCopyBundle } from "../../../tools/video-pipeline/bundle_project.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const VIDEO_ROOT = path.resolve(__dirname, "../../..");
const ENTRY = path.join(PROJECT_DIR, "src/index.ts");
const OUT_DIR = path.join(PROJECT_DIR, "preview/check-vertical");
const BROWSER_EXE = path.join(
  VIDEO_ROOT,
  "node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHECK_FRAMES = [
  { frame: 66, name: "v01_act1_hook.png" },
  { frame: 136, name: "v02_act1_brush_painting.png" },
  { frame: 214, name: "v03_act1_title_caustic_egg.png" },
  { frame: 344, name: "v04_act2a_three_quotes.png" },
  { frame: 462, name: "v05_act2b_doorway_welcome.png" },
  { frame: 512, name: "v06_act2b_door_aperture_mid.png" },
  { frame: 648, name: "v07_act2b_mobile_reading.png" },
  { frame: 810, name: "v08_egg2_gold_thread_switch.png" },
  { frame: 834, name: "v09_act3a_vinyl_ripple.png" },
  { frame: 910, name: "v10_act3a_vinyl_lyric1.png" },
  { frame: 1018, name: "v11_act3a_lightsout_enter.png" },
  { frame: 1106, name: "v12_act3a_lightsout_leaf_egg.png" },
  { frame: 1236, name: "v13_act3b_breakout_mid.png" },
  { frame: 1320, name: "v14_act3b_sunlit_paper_lyric.png" },
  { frame: 1468, name: "v15_act3b_paper_island_lyric.png" },
  { frame: 1612, name: "v16_act3b_twilight_crowd_lyric.png" },
  { frame: 1776, name: "v17_act3b_both_glow_lyric.png" },
  { frame: 1938, name: "v18_act3c_dual_joy_merge.png" },
  { frame: 1998, name: "v19_act3c_cat_comet_arc.png" },
  { frame: 2064, name: "v20_act4_cat_blink_beat.png" },
  { frame: 2266, name: "v21_act4_finale_sheen.png" },
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3))) : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 6436;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", {
    browserExecutable: fs.existsSync(BROWSER_EXE) ? BROWSER_EXE : undefined,
    chromiumOptions: { gl: "angle" },
  });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldEP03Vertical",
      puppeteerInstance: browser,
      port,
    });
    for (const job of jobs) {
      const out = path.join(OUT_DIR, job.name);
      await renderStill({
        composition: comp,
        serveUrl,
        frame: job.frame,
        output: out,
        imageFormat: "png",
        puppeteerInstance: browser,
        port,
      });
      console.log(`[ok] f${job.frame} -> ${job.name}`);
    }
  } finally {
    await browser.close({ silent: false });
  }
}

console.log(`[bundle] preparing BeingSmallWorldEP03Vertical (${jobs.length} frames, zero-copy + auto-cleanup)...`);
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-ep03v-check" }, async ({ serveUrl }) => {
    await renderJobs(serveUrl);
  });
} else {
  await withZeroCopyBundle(
    { entryPoint: ENTRY, project: "BeingSmallWorldEP03" },
    async ({ serveUrl }) => {
      await renderJobs(serveUrl);
    },
  );
}
