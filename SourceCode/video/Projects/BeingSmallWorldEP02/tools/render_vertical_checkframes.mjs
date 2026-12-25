// 批量抽取 BeingSmallWorldEP02Vertical（9:16 竖屏视频号预告版 · 2100f）全片关键帧用于逐张目检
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
  { frame: 76, name: "v01_act1_heat_hook.png" },
  { frame: 148, name: "v02_act1_brush_painting.png" },
  { frame: 248, name: "v03_act1_title_lamps_egg.png" },
  { frame: 380, name: "v04_act2a_three_quotes.png" },
  { frame: 522, name: "v05_act2b_doorway_welcome.png" },
  { frame: 572, name: "v06_act2b_door_aperture_mid.png" },
  { frame: 700, name: "v07_act2b_mobile_reading.png" },
  { frame: 856, name: "v08_egg2_gold_thread_switch.png" },
  { frame: 882, name: "v09_act3a_vinyl_ripple.png" },
  { frame: 936, name: "v10_act3a_vinyl_lyric1.png" },
  { frame: 1016, name: "v11_act3a_lightsout_enter.png" },
  { frame: 1098, name: "v12_act3a_lightsout_leaf_egg.png" },
  { frame: 1204, name: "v13_act3b_breakout_mid.png" },
  { frame: 1388, name: "v14_act3b_climax_amber_lyric.png" },
  { frame: 1608, name: "v15_act3b_wind_ease_lyric.png" },
  { frame: 1748, name: "v16_act3c_thermal_poles.png" },
  { frame: 1806, name: "v17_act3c_lantern_closure.png" },
  { frame: 1840, name: "v18_act3c_cat_comet_arc.png" },
  { frame: 1902, name: "v19_act4_cat_blink_beat.png" },
  { frame: 2108, name: "v20_act4_finale_sheen.png" },
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3))) : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 6426;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", {
    browserExecutable: fs.existsSync(BROWSER_EXE) ? BROWSER_EXE : undefined,
    chromiumOptions: { gl: "angle" },
  });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldEP02Vertical",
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

console.log(`[bundle] preparing BeingSmallWorldEP02Vertical (${jobs.length} frames, zero-copy + auto-cleanup)...`);
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-ep02v-check" }, async ({ serveUrl }) => {
    await renderJobs(serveUrl);
  });
} else {
  await withZeroCopyBundle(
    { entryPoint: ENTRY, project: "BeingSmallWorldEP02" },
    async ({ serveUrl }) => {
      await renderJobs(serveUrl);
    },
  );
}
