// 批量抽取 BeingSmallWorldV8 (V8.2 稳像画廊紧致版 · 79.0s / 2370f) 全片关键节点静帧用于视觉自检
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { withBundleServeUrl, withZeroCopyBundle } from "../../../tools/video-pipeline/bundle_project.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const ENTRY = path.join(PROJECT_DIR, "src/index.ts");
const OUT_DIR = path.join(PROJECT_DIR, "preview/v8-check");
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHECK_FRAMES = [
  { frame: 45, name: "c01_m1_spiral_open.png" },              // 1.5s: 星璇渐亮 + 稳像亚麻油画
  { frame: 340, name: "c02_m1_title_settled.png" },           // 11.3s: 第一乐章全貌 + 独白字幕
  { frame: 530, name: "c03_m2_ep01_left_showcase.png" },      // 17.7s: 方向 1 · exp01 左画框黑胶 + 右诗句 + 顶部 7 色光谱线 + S04
  { frame: 620, name: "c04_m2_ep02_right_showcase.png" },     // 20.7s: 方向 1 · exp02 右画框黑胶 + 左诗句
  { frame: 710, name: "c05_m2_ep03_left_showcase.png" },      // 23.7s: 方向 1 · exp03 南法亮墙高对比检核
  { frame: 805, name: "c06_m2_ep04_full_breath.png" },        // 26.8s: exp04 纯全幅玻璃穹顶大提琴呼吸 + S02
  { frame: 895, name: "c07_m2_ep05_right_showcase.png" },     // 29.8s: 方向 1 · exp05 雨后大道
  { frame: 985, name: "c08_m2_ep06_courtyard_true.png" },     // 32.8s: 方向 1 · exp06 真正 06 号暖灯石墙庭院（绝非岸边重复！）
  { frame: 1090, name: "c09_m2_ep07_shore_once.png" },        // 36.3s: 方向 1 · exp07 岸边石堤（唯一一次出场牵入暗房）
  { frame: 1240, name: "c10_m3_pigment_index.png" },          // 41.3s: 第三乐章 01 · 按画色入场（1:1 零缩放零网格锐利检核）
  { frame: 1490, name: "c11_m3_brush_reading.png" },          // 49.7s: 第三乐章 02 · 随笔刷静读
  { frame: 1730, name: "c12_m3_vinyl_aura.png" },             // 57.7s: 第三乐章 03 · 旋起一首同名歌 + S07
  { frame: 1948, name: "c13_m4_cat_blink_beat.png" },         // 64.9s: 精准踩中「感谢收听」的小猫慢眨眼峰 (f051)
  { frame: 2010, name: "c14_m4_cat_morphing.png" },           // 67.0s: 踩点「我是 Being。」气口变身
  { frame: 2200, name: "c15_m4_finale_lockup_style1.png" },   // 73.3s: 样式 1 通栏大网址 podcast.being.net.ai + BEING
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3))) : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 5918;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldV8",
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

console.log(`[bundle] preparing BeingSmallWorldV8 (${jobs.length} frames, zero-copy + auto-cleanup)...`);
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-v8-check" }, async ({ serveUrl }) => {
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
