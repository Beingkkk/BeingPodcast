import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, "../../../../episodes");
const DST_DIR = path.resolve(__dirname, "../resource/voices");

fs.mkdirSync(DST_DIR, { recursive: true });

const FILES = [
  { ep: "ep01", dir: "ep-01-small-foothold", scene: "S01" },
  { ep: "ep01", dir: "ep-01-small-foothold", scene: "S03" },
  { ep: "ep02", dir: "ep-02-excitement-and-solitude", scene: "S02" },
  { ep: "ep02", dir: "ep-02-excitement-and-solitude", scene: "S04" },
  { ep: "ep03", dir: "ep-03-unburdened-ai-talk", scene: "S01" },
  { ep: "ep03", dir: "ep-03-unburdened-ai-talk", scene: "S02" },
  { ep: "ep04", dir: "ep-04-open-road-ahead", scene: "S02" },
  { ep: "ep04", dir: "ep-04-open-road-ahead", scene: "S03" },
  { ep: "ep05", dir: "ep-05-shedding-the-old-shell", scene: "S01" },
  { ep: "ep05", dir: "ep-05-shedding-the-old-shell", scene: "S04" },
  { ep: "ep06", dir: "ep-06-gentle-expectation", scene: "S01" },
  { ep: "ep06", dir: "ep-06-gentle-expectation", scene: "S06" },
];

for (const f of FILES) {
  for (const ext of [".wav", ".json"]) {
    const src = path.join(SRC_ROOT, f.dir, "tts", `${f.scene}${ext}`);
    const dst = path.join(DST_DIR, `${f.ep}_${f.scene}${ext}`);
    fs.copyFileSync(src, dst);
  }
}

function norm(s) {
  return s.replace(/[\s「」『』“”"‘’'，。、：；！？…—\-]/g, "").toLowerCase();
}

function findPhrase(jsonPath, needle) {
  const words = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const chars = [];
  for (const w of words) {
    const cleaned = norm(w.word || "");
    if (!cleaned) continue;
    for (const ch of cleaned) {
      chars.push({ ch, start: w.start, end: w.end, raw: w.word });
    }
  }
  const full = chars.map((c) => c.ch).join("");
  const target = norm(needle);
  const idx = full.indexOf(target);
  if (idx < 0) return null;
  const first = chars[idx];
  const last = chars[idx + target.length - 1];
  return {
    needle,
    start: Number(first.start.toFixed(3)),
    end: Number(last.end.toFixed(3)),
    dur: Number((last.end - first.start).toFixed(3)),
  };
}

const QUERIES = [
  ["ep01_S01", "AI进步得很快而人找不到落脚点"],
  ["ep01_S03", "我目前能确认的落脚点很小"],
  ["ep01_S03", "只是此刻我确实站在这里"],
  ["ep02_S02", "我最多的感受不是失落而是兴奋"],
  ["ep02_S02", "你心里正为一种新的可能性发热周围却安静得像什么都没有发生"],
  ["ep02_S04", "我就想先走进去看看"],
  ["ep03_S01", "作为INFJ我好像真的从这件事里找到了久违的乐趣"],
  ["ep03_S02", "让思考本身重新变得好玩起来"],
  ["ep04_S02", "并行经营我自己的世界写一篇文章做一段视频出一首音乐"],
  ["ep04_S02", "我开始用这些空余并行经营我自己的世界写一篇文章做一段视频出一首音乐"],
  ["ep04_S03", "前路开阔管它坎坷"],
  ["ep05_S01", "对做了很多年技术的人来说最隐蔽的舒适区恰恰是埋头干活"],
  ["ep05_S04", "把那层熟悉的旧壳子真正剥掉了"],
  ["ep06_S01", "人身上最可贵的究竟是什么"],
  ["ep06_S06", "当技术不断往前推进的时候总得有人心里还惦记着人的尺度"],
];

const results = {};
for (const [key, phrase] of QUERIES) {
  const jp = path.join(DST_DIR, `${key}.json`);
  const found = findPhrase(jp, phrase);
  results[`${key}:${phrase}`] = found;
  console.log(key, found ? `${found.start}s -> ${found.end}s (${found.dur}s)` : "NOT FOUND", "|", phrase);
}
fs.writeFileSync(path.join(DST_DIR, "quotes-index.json"), JSON.stringify(results, null, 2), "utf8");
