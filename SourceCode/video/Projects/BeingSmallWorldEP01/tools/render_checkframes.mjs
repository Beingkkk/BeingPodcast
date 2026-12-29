// 批量抽取 BeingSmallWorldEP01（58.0s 短促版 · 1740f）全片关键节点静帧用于视觉验收
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { withBundleServeUrl, withZeroCopyBundle } from "../../../tools/video-pipeline/bundle_project.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const ENTRY = path.join(PROJECT_DIR, "src/index.ts");
const OUT_DIR = path.join(PROJECT_DIR, "preview/check");
fs.mkdirSync(OUT_DIR, { recursive: true });

const SHIFT = 174;
const CHECK_FRAMES = [
  { frame: 40, name: "c01_act1_drift_anxiety.png" },                // 1.33s: 方向 1 暗底 + 方案 A 霞鹜文楷焦虑钩子
  { frame: 132, name: "c02_act1_brush_painting.png" },              // 4.40s: 刻度制动 + 刮刀点燃琥珀书桌中段
  { frame: 188, name: "c03_act1_title_settled.png" },               // 6.27s: 琥珀书桌完整 + 方案 A 书封主标题 + 彩蛋 1 纸面落墨
  { frame: 282, name: "c04_act2a_three_questions.png" },            // 9.40s: 暗房「三问留白」暖琥珀短笔刷（舒展版）
  { frame: 374, name: "e01a_doorway_slit_breath.png" },             // 12.47s: 提琴落音留白 + 暗房中央暖金竖向微缝初亮
  { frame: 422, name: "e01b_doorway_welcome_voice.png" },           // 14.07s: 提气场「欢迎收听 Being 的声场」稳立于竖向光缝前
  { frame: 459, name: "e01c_door_aperture_crack.png" },             // 15.30s: 方案 A 暗房暖光门缝初推（文字已彻底归零、中央显影顶栏）
  { frame: 466, name: "e01d_door_aperture_mid.png" },               // 15.53s: 方案 A 门扇羽化暖金光边扫过书桌油画与正文中段
  { frame: 474, name: "e01e_door_aperture_wide.png" },              // 15.80s: 方案 A 门扇优雅敞开全幅 2.8K 暗房官网
  { frame: 410 + SHIFT, name: "c05_act2b_brush_reading.png" },      // 19.47s: 真 2.8K 暗房阅读页 + 真实琥珀颜料笔刷
  { frame: 572 + SHIFT, name: "e02a_egg2_gold_thread_launch.png" }, // 24.87s: 彩蛋 2 金丝刚从「乐观那一步」高亮下尾飘出
  { frame: 583 + SHIFT, name: "e02b_egg2_gold_thread_kiss.png" },   // 25.23s: 彩蛋 2 金丝拂过暗廊吻上左侧黑胶外缘
  { frame: 598 + SHIFT, name: "c06_act3a_vinyl_ripple.png" },       // 25.73s: 点开黑胶 + 封面挖空琥珀金×普鲁士蓝油彩涟漪
  { frame: 773 + SHIFT, name: "e03_lightsout_cover_repaired.png" }, // 31.57s: 熄灯切入瞬间（封面无痕修复）
  { frame: 840 + SHIFT, name: "c07_act3a_lightsout_gallery.png" },  // 33.80s: 真实「熄灯听画」+ 彩蛋 3 暖阳绿叶拂过黑胶暖光外缘
  { frame: 990 + SHIFT, name: "c08_act3b_breakout_mid.png" },       // 38.80s: 踩鼓点斜光刮刀破框入全屏油画瞬间
  { frame: 1138 + SHIFT, name: "c09_act3b_climax_vinyl_lyric.png" },// 43.73s: 全屏书桌活画 + 半月黑胶频谱 + 院线歌词落墨下划线
  { frame: 1256 + SHIFT, name: "e04a_egg4_distant_marks_peak.png" },// 47.67s: 彩蛋 4 远方刻度 (2027·2028·?) 模糊闪现
  { frame: 1322 + SHIFT, name: "c10_act3c_foothold_closure.png" },  // 49.87s: 彩蛋 4 远方刻度淡隐归零，只留中央星点与「此刻 · FOOTHOLD」
  { frame: 1378 + SHIFT, name: "c11_act3c_cat_comet_arc.png" },     // 51.73s: 左上角 TIASAILE 小猫甩出 G¹ 金星轨弧线
  { frame: 1442 + SHIFT, name: "c12_act4_cat_blink_beat.png" },     // 53.87s: 莫奈光环合拢 + 顶叶真猫精准踩「感谢收听」慢眨眼
  { frame: 1510 + SHIFT, name: "c13_act4_cat_morphing.png" },       // 56.13s: 踩「我是 Being。」气口变身 TIASAILE 紫金徽章
  { frame: 1648 + SHIFT, name: "c14_act4_finale_sheen_style1.png" },// 60.73s: 样式 1 通栏大网址烫金暖扫光 + 古铜金三星 + BEING
];

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) || "";
const onlySet = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
const jobs = onlySet
  ? CHECK_FRAMES.filter((j) => onlySet.has(j.name.slice(0, 3)) || onlySet.has(j.name.slice(0, 4)))
  : CHECK_FRAMES;
const bundleArg = process.argv.find((a) => a.startsWith("--bundle="))?.slice(9) || "";
const portArg = process.argv.find((a) => a.startsWith("--port="))?.slice(7);
const port = portArg ? Number(portArg) : 6418;

async function renderJobs(serveUrl) {
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  try {
    const comp = await selectComposition({
      serveUrl,
      id: "BeingSmallWorldEP01",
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

console.log(`[bundle] preparing BeingSmallWorldEP01 (${jobs.length} frames, zero-copy + auto-cleanup)...`);
if (bundleArg) {
  await withBundleServeUrl(bundleArg, { tag: "bsw-ep01-check" }, async ({ serveUrl }) => {
    await renderJobs(serveUrl);
  });
} else {
  await withZeroCopyBundle(
    { entryPoint: ENTRY, project: "BeingSmallWorldEP01" },
    async ({ serveUrl }) => {
      await renderJobs(serveUrl);
    }
  );
}
