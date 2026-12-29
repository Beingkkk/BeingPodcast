// 将 V8 印象派油画总序 8 条活态油画 MP4（open00_canvas + exp01..exp07）按原生 24fps 1:1 零重复抽帧（每段精确 192 帧，1920x1080 JPEG）
// 配合 FrameSequenceLayer 的相邻两帧微融（smoothBlend=true），彻底消除 24->30 硬重复抽帧导致的顿挫抖动！
// 输出至 SourceCode/public/being-small-world/v8-oil/frames/<id>/f001.jpg.. + manifest.json
// 用法：node SourceCode/Projects/BeingSmallWorld/tools/extract_v8_oil_frames.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const FFMPEG = path.join(ROOT, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
const VIDEOS_DIR = path.join(ROOT, "Projects/BeingSmallWorld/resource/v8-oil/videos");
const OUT_ROOT = path.join(ROOT, "public/being-small-world/v8-oil/frames");
const IDS = ["open00_canvas", "exp01", "exp02", "exp03", "exp04", "exp05", "exp06", "exp07"];

fs.mkdirSync(OUT_ROOT, { recursive: true });
const manifest = { fps: 24, width: 1920, height: 1080, clips: {} };

for (const id of IDS) {
  const mp4 = path.join(VIDEOS_DIR, `${id}.mp4`);
  if (!fs.existsSync(mp4)) {
    console.warn(`[skip] missing ${mp4}`);
    continue;
  }
  const outDir = path.join(OUT_ROOT, id);
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) {
    if (f.endsWith(".jpg")) fs.unlinkSync(path.join(outDir, f));
  }
  // 不强制 -r 30，1:1 按原生 24fps 完整抽取 192 帧，零重复帧、零丢帧
  const args = [
    "-v", "error",
    "-i", mp4,
    "-vsync", "0",
    "-vf", "scale=1920:1080:flags=lanczos",
    "-q:v", "2",
    path.join(outDir, "f%03d.jpg"),
  ];
  const res = spawnSync(FFMPEG, args, { encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error(`ffmpeg extract failed for ${id}: ${res.stderr || res.status}`);
  }
  const count = fs.readdirSync(outDir).filter((f) => f.endsWith(".jpg")).length;
  manifest.clips[id] = { dir: `being-small-world/v8-oil/frames/${id}`, totalFrames: count, fps: 24 };
  console.log(`[ok] ${id}: ${count} frames (native 24fps, 1920x1080) -> ${outDir}`);
}

fs.writeFileSync(path.join(OUT_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
console.log(`[ok] manifest written (${Object.keys(manifest.clips).length}/8 clips)`);
