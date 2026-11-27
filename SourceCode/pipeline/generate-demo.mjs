import fs from 'node:fs';
import path from 'node:path';
import { episodeDir, writeJson } from './lib/paths.mjs';
import { buildContinuousScript, parsePodcastScript } from './lib/script-parser.mjs';
import { buildEpisodeTranscript } from './lib/timeline.mjs';
import { writePcmWav } from './lib/wav-utils.mjs';

const DEMO_EPISODES = [
  {
    slug: 'ep-01-human-agent-boundary',
    episodeNumber: 1,
    column: 'human-society',
    publishedAt: '2026-11-26',
    title: '当 Agent 接手执行，人还剩下哪些不可让渡的判断？',
    summary: '在越来越多的业务流程被 Agent 自动化之后，人的核心价值不再是更快地敲代码，而是定义什么是可验收的真实结果。',
    chordFreqs: [220.0, 277.18, 329.63, 415.3],
    coverSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
  <defs>
    <linearGradient id="spot1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.26"/>
      <stop offset="45%" stop-color="#DCE3EE" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#090B0F" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="1000" fill="#090B0F"/>
  <polygon points="0,0 320,0 1000,760 1000,1000 620,1000 0,320" fill="url(#spot1)"/>
  <rect x="72" y="72" width="856" height="856" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="2"/>
  <circle cx="390" cy="500" r="185" fill="none" stroke="#F5F6F8" stroke-opacity="0.82" stroke-width="14"/>
  <circle cx="610" cy="500" r="185" fill="none" stroke="#9AA3B5" stroke-opacity="0.72" stroke-width="14"/>
  <circle cx="500" cy="500" r="22" fill="#FFFFFF"/>
  <path d="M120 790 H330 L368 742 L412 838 L458 724 L506 846 L552 740 L594 812 L630 790 H880" fill="none" stroke="#DCE3EE" stroke-opacity="0.7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
    articleText: `欢迎收听 Being 声场。今天这一期，我们聊一个在一线交付里越来越无法回避的问题：当 Agent 能够自动拆解需求、写完代码并跑通测试，人类工程师的不可替代性到底退守到了哪里？

很多团队引入 AI 之后产生过一个错觉，以为交付周期缩短了，管理成本就会跟着下降。真实情况恰恰相反，生成代码的门槛越低，系统里出现看似合理、实则脆弱实现的概率就越高。

在这个阶段，人唯一不能让渡出去的，是两件事：第一，定义问题的边界与验收标准；第二，在系统发生隐性偏移时，敢于拍板并承担兜底责任。好的架构从来不是追求让模型无所不能，而是把模型的不确定性关进清晰的边界之内。感谢收听本期 Being 声场，我们下一期见。
`,
  },
  {
    slug: 'ep-02-abstraction-not-vanishing',
    episodeNumber: 2,
    column: 'tech-philosophy',
    publishedAt: '2026-11-24',
    title: '代码在变便宜，为什么架构抽象反而更贵了？',
    summary: 'AI 降低了局部实现的边际成本，却放大了边界不清的代价。回到软件工程本质，谈谈抽象层的真正生命周期。',
    chordFreqs: [196.0, 246.94, 293.66, 369.99],
    coverSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
  <defs>
    <linearGradient id="spot2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
      <stop offset="48%" stop-color="#C4CBD8" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#08090D" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="1000" fill="#08090D"/>
  <polygon points="0,0 280,0 960,840 960,1000 540,1000 0,360" fill="url(#spot2)"/>
  <rect x="96" y="96" width="808" height="808" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="2"/>
  <rect x="200" y="200" width="600" height="600" fill="none" stroke="#9AA3B5" stroke-opacity="0.34" stroke-width="2"/>
  <rect x="305" y="305" width="390" height="390" fill="none" stroke="#DCE3EE" stroke-opacity="0.68" stroke-width="3"/>
  <rect x="415" y="415" width="170" height="170" fill="#F5F6F8"/>
  <line x1="200" y1="500" x2="800" y2="500" stroke="#FFFFFF" stroke-width="1.5" opacity="0.22"/>
  <line x1="500" y1="200" x2="500" y2="800" stroke="#FFFFFF" stroke-width="1.5" opacity="0.22"/>
</svg>`,
    articleText: `过去写一套业务模块，成本大头花在敲键盘和查接口上。现在 AI 几秒钟就能吐出几百行看似整齐的实现，这让我们误以为抽象不再重要。但只要系统运行超过三个月，你就会发现，没有经过业务建模的生成代码，正在以十倍的速度制造隐形耦合。

架构设计的核心从来不是堆砌名词，而是回答一个朴素的问题：当明天需求变化时，究竟有多少个文件必须一起修改？如果一个变化会穿透三层目录引发连锁回归，那无论底层代码是谁写的，这个系统都已经失去了可演进性。

克制的抽象不是过度设计，而是在关键节点保留可替换的接口，让真实交付始终处于可控区间。感谢收听技术之思，下期我们继续拆解真实工程现场。
`,
  },
];

function synthesizeDemoSceneWav(filePath, durationSec, freqs, sceneIndex) {
  const sr = 22050;
  const totalSamples = Math.round(durationSec * sr);
  const samples = new Float32Array(totalSamples);
  const rootShift = 1 + sceneIndex * 0.06;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sr;
    const envIn = Math.min(1, t / 0.45);
    const envOut = Math.min(1, (durationSec - t) / 0.65);
    // 叠加多频节奏包络，使深夜电台电磁波示波器具备自然的呼吸与律动
    const pulse = 0.56 + 0.28 * Math.sin(2 * Math.PI * 0.65 * t) + 0.16 * Math.sin(2 * Math.PI * 1.9 * t);

    let val = 0;
    freqs.forEach((f, idx) => {
      const freq = f * rootShift;
      const weight = 0.18 / (idx + 1);
      val += Math.sin(2 * Math.PI * freq * t) * weight;
    });

    if (t < 2.2) {
      const bellEnv = Math.exp(-t * 2.2) * 0.16;
      val += Math.sin(2 * Math.PI * (freqs[2] * 2 * rootShift) * t) * bellEnv;
    }

    samples[i] = val * envIn * envOut * pulse;
  }

  writePcmWav(filePath, samples, sr);
}

function buildDemoSentenceTiming(sentences) {
  const meta = [];
  const words = [];
  let t = 0.28;

  for (const sent of sentences) {
    const dur = Math.max(1.8, Math.round((sent.length / 5.4) * 100) / 100);
    const start = Math.round(t * 1000) / 1000;
    const end = Math.round((t + dur) * 1000) / 1000;
    meta.push({ text: sent, start, end });

    const tokens = sent.match(/[A-Za-z0-9]+|./g) || [];
    const step = tokens.length > 0 ? dur / tokens.length : dur;
    tokens.forEach((tok, idx) => {
      words.push({
        word: tok,
        start: Math.round((start + idx * step) * 1000) / 1000,
        end: Math.round((start + (idx + 1) * step) * 1000) / 1000,
      });
    });

    t = end + 0.32;
  }

  return {
    durationSec: Math.round((t + 0.5) * 1000) / 1000,
    meta,
    words,
  };
}

function main() {
  for (const demo of DEMO_EPISODES) {
    const epRoot = episodeDir(demo.slug);
    const sourceDir = path.join(epRoot, 'source');
    const ttsDir = path.join(epRoot, 'tts');
    const assetsDir = path.join(epRoot, 'assets');
    const distDir = path.join(epRoot, 'dist');
    fs.mkdirSync(sourceDir, { recursive: true });
    fs.mkdirSync(ttsDir, { recursive: true });
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.mkdirSync(distDir, { recursive: true });

    fs.writeFileSync(path.join(sourceDir, 'article.md'), demo.articleText, 'utf8');

    const continuousScript = buildContinuousScript(demo.articleText);
    const scriptPath = path.join(epRoot, 'script.md');
    fs.writeFileSync(scriptPath, continuousScript, 'utf8');
    fs.writeFileSync(path.join(assetsDir, 'cover.svg'), demo.coverSvg, 'utf8');
    fs.copyFileSync(path.join(assetsDir, 'cover.svg'), path.join(distDir, 'cover.svg'));

    const scenes = parsePodcastScript(continuousScript);
    const sceneFiles = [];

    scenes.forEach((scene, sIdx) => {
      const allSents = scene.paragraphs.flatMap((p) => p.sentences);
      const timing = buildDemoSentenceTiming(allSents);
      const wavPath = path.join(ttsDir, `${scene.sid}.wav`);
      synthesizeDemoSceneWav(wavPath, timing.durationSec, demo.chordFreqs, sIdx);
      writeJson(path.join(ttsDir, `${scene.sid}.meta.json`), timing.meta);
      writeJson(path.join(ttsDir, `${scene.sid}.json`), timing.words);

      sceneFiles.push({
        sid: scene.sid,
        durationSec: timing.durationSec,
        meta: timing.meta,
        words: timing.words,
      });
    });

    const introPad = 1.6;
    const sceneGap = 0.6;
    const outroPad = 2.0;
    const timelineRes = buildEpisodeTranscript({
      slug: demo.slug,
      scenes,
      sceneFiles,
      introPad,
      sceneGap,
      outroPad,
    });

    synthesizeDemoSceneWav(
      path.join(distDir, 'audio.wav'),
      timelineRes.totalDurationSec,
      demo.chordFreqs,
      0
    );
    writeJson(path.join(distDir, 'transcript.json'), timelineRes.transcript);

    writeJson(path.join(epRoot, 'episode.json'), {
      slug: demo.slug,
      episodeNumber: demo.episodeNumber,
      title: demo.title,
      column: demo.column,
      summary: demo.summary,
      publishedAt: demo.publishedAt,
      durationSec: timelineRes.totalDurationSec,
      chapterCount: timelineRes.chaptersCount,
      feishuUrl: '',
      isDemo: true,
      status: 'published',
      bgmNotes: '示例合成环境音（上线前请用 run-tts.mjs 与 mix-episode.mjs 替换）',
      files: {
        audio: 'audio.wav',
        cover: 'cover.svg',
        transcript: 'transcript.json',
      },
    });

    console.log(`已生成示例单集：${demo.slug}（${timelineRes.totalDurationSec}s，${timelineRes.sentenceCount} 句）`);
  }
}

main();
