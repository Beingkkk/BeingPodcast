// 批量抽取 BeingSmallWorldEP01Vertical（9:16 竖屏视频号预告版 · 1914f）全片关键帧用于视觉验收
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { withBundleServeUrl, withZeroCopyBundle } from "../../../tools/video-pipeline/bundle_project.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const ENTRY = path.join(PROJECT_DIR, "src/index.ts");
const OUT_DIR = path.join(PROJECT_DIR, "preview/check-vertical");
fs.mkdirSync(OUT_DIR, { recursive: true });

const SHIFT = 174;
const CHECK_FRAMES = [
  { frame: 40, name: "v01_act1_drift_anxiety.png" },
  { frame: 132, name: "v02_act1_brush_painting.png" },
  { frame: 188, name: "v03_act1_title_ink_egg.png" },
  { frame: 282, name: "v04_act2a_three_questions.png" },
  { frame: 422, name: "v05_act2b_doorway_welcome.png" },
  { frame: 466, name: "v06_act2b_door_aperture_mid.png" },
  { frame: 584, name: "v07_act2b_mobile_reading.png" },
  { frame: 746, name: "v08_egg2_gold_thread_switch.png" },
  { frame: 772, name: "v09_act3a_vinyl_ripple.png" },
  { frame: 830, name: "v10_act3a_vinyl_lyric1.png" },
  { frame: 924, name: "v11_act3a_lightsout_enter.png" },
  { frame: 1018, name: "v12_act3a_lightsout_leaf_egg.png" },
  { frame: 990 + SHIFT, name: "v13_act3b_breakout_mid.png" },
  { frame: 1138 + SHIFT, name: "v14_act3b_climax_lyric.png" },
  { frame: 1256 + SHIFT, name: "v15_act3c_distant_marks.png" },
  { frame: 1322 + SHIFT, name: "v16_act3c_foothold_closure.png" },
  { frame: 1378 + SHIFT, name: "v17_act3c_cat_comet_arc.png" },
  { frame: 1442 + SHIFT, name: "v18_act4_cat_blink_beat.png" },
  { frame: 1510 + SHIFT, name: "v19_act4_cat_morphing.png" },
  { frame: 1648 + SHIFT, name: "v20_act4_finale_sheen.png" },
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3))) : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 6422;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldEP01Vertical",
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

console.log(`[bundle] preparing BeingSmallWorldEP01Vertical (${jobs.length} frames, zero-copy + auto-cleanup)...`);
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-ep01v-check" }, async ({ serveUrl }) => {
    await renderJobs(serveUrl);
  });
} else {
  await withZeroCopyBundle(
    { entryPoint: ENTRY, project: "BeingSmallWorldEP01" },
    async ({ serveUrl }) => {
      await renderJobs(serveUrl);
    },
  );
}
