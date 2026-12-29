import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { withBundleServeUrl, withZeroCopyBundle } from "../../../tools/video-pipeline/bundle_project.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const ENTRY = path.join(PROJECT_DIR, "src/index.ts");
const OUT_DIR = path.join(PROJECT_DIR, "preview/v8-sf");
fs.mkdirSync(OUT_DIR, { recursive: true });

const ALL_FRAMES = [
  { frame: 0, name: "sf01_order_to_oil.png" },
  { frame: 1, name: "sf02_impasto_river.png" },
  { frame: 2, name: "sf03_darkroom_gallery.png" },
  { frame: 3, name: "sf04_cat_halo_finale.png" },
  { frame: 4, name: "sf03b_pigment_index.png" },
];

const onlyArg = process.argv.find((a) => a.startsWith("--frames="))?.slice(9) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((x) => Number(x.trim()))) : null;
const jobs = onlySet ? ALL_FRAMES.filter((j) => onlySet.has(j.frame)) : ALL_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 5919;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldStyleframesV8",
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
      console.log(`[ok] frame ${job.frame} -> ${out}`);
    }
  } finally {
    await browser.close({ silent: false });
  }
}

console.log("[bundle] preparing BeingSmallWorldStyleframesV8 (zero-copy + auto-cleanup)...");
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-v8-sf" }, async ({ serveUrl }) => {
    await renderJobs(serveUrl);
  });
} else {
  await withZeroCopyBundle(
    { entryPoint: ENTRY, project: "BeingSmallWorld" },
    async ({ serveUrl }) => {
      await renderJobs(serveUrl);
    }
  );
}
