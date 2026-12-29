// 批量抽取 BeingSmallWorldEP08Vertical（9:16 竖屏视频号预告版 · 2700f）全片关键帧用于逐张目检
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
  { frame: 68, name: "v01_act1_hook1.png" },
  { frame: 145, name: "v02_act1_brush_hook2.png" },
  { frame: 200, name: "v03_act1_oil_hook2_full.png" },
  { frame: 284, name: "v04_act1_title_armillary_egg.png" },
  { frame: 360, name: "v05_act2a_three_quotes.png" },
  { frame: 444, name: "v06_act2b_doorway_welcome.png" },
  { frame: 488, name: "v07_act2b_door_aperture_mid.png" },
  { frame: 720, name: "v08_act2b_mobile_reading_mid.png" },
  { frame: 1068, name: "v09_act2b_mobile_reading_end.png" },
  { frame: 1094, name: "v10_egg2_unnamed_thread_switch.png" },
  { frame: 1118, name: "v11_act3a_vinyl_ripple.png" },
  { frame: 1225, name: "v12_act3a_vinyl_bridge_lyric.png" },
  { frame: 1320, name: "v13_act3a_lightsout_enter.png" },
  { frame: 1395, name: "v14_act3a_lightsout_leaf_egg.png" },
  { frame: 1514, name: "v15_act3b_breakout_mid.png" },
  { frame: 1595, name: "v16_act3b_window_glint_lyric.png" },
  { frame: 1775, name: "v17_act3b_window_beyond_lyric.png" },
  { frame: 1898, name: "v18_act3b_ecology_transition.png" },
  { frame: 2095, name: "v19_act3b_ecology_unnamed_lyric.png" },
  { frame: 2300, name: "v20_act3c_closure_ruler.png" },
  { frame: 2365, name: "v21_act3c_cat_comet_arc.png" },
  { frame: 2433, name: "v22_act4_cat_blink_beat.png" },
  { frame: 2635, name: "v23_act4_finale_sheen.png" },
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3))) : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 6486;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", {
    browserExecutable: fs.existsSync(BROWSER_EXE) ? BROWSER_EXE : undefined,
    chromiumOptions: { gl: "angle" },
  });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldEP08Vertical",
      puppeteerInstance: browser,
      port,
    });
    for (const j of jobs) {
      const outPath = path.join(OUT_DIR, j.name);
      await renderStill({
        composition: comp,
        serveUrl,
        output: outPath,
        frame: j.frame,
        imageFormat: "png",
        puppeteerInstance: browser,
        port,
      });
      console.log(`[ok] f${String(j.frame).padStart(4, "0")} -> ${j.name}`);
    }
  } finally {
    await browser.close({ silent: true });
  }
}

async function main() {
  if (bundleArg) {
    console.log(`[1/2] Reusing existing bundle at ${bundleArg} (port=${port})...`);
    await withBundleServeUrl(bundleArg, { tag: "bsw-ep08v-check" }, async ({ serveUrl }) => {
      console.log(`[2/2] Rendering ${jobs.length} vertical checkframes -> ${OUT_DIR}`);
      await renderJobs(serveUrl);
    });
  } else {
    console.log(`[1/2] Zero-copy bundling BeingSmallWorldEP08Vertical (port=${port})...`);
    await withZeroCopyBundle(
      { entryPoint: ENTRY, project: "BeingSmallWorldEP08" },
      async ({ serveUrl }) => {
        console.log(`[2/2] Rendering ${jobs.length} vertical checkframes -> ${OUT_DIR}`);
        await renderJobs(serveUrl);
      },
    );
  }
  console.log("ALL CHECKFRAMES DONE!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
