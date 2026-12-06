import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildSloganScriptMarkdown } from '../build-slogans.mjs';
import { resolveEpisodeColumn, resolvePodcastTtsConfig } from '../lib/paths.mjs';
import { buildBgmLoopFilter, buildFfmpegArgs, findAssetThemeSong, resolveMixTimings } from '../mix-episode.mjs';
import {
  applyTranscriptParagraphSpacing,
  buildContinuousScript,
  formatSid,
  lintScriptForTTS,
  parsePodcastScript,
  splitSentences,
} from '../lib/script-parser.mjs';
import { alignWordsToSentenceText, buildEpisodeTranscript } from '../lib/timeline.mjs';
import { readWavDurationSec, writePcmWav } from '../lib/wav-utils.mjs';
import { buildCatalogEpisode, copyEpisodeWebFiles } from '../sync-site.mjs';

test('transcript spacing preserves adjacent source lines and falls back for edited paragraphs', () => {
  const paragraph = (text) => ({ sentences: [{ text, start: 12, end: 13 }] });
  const transcript = {
    chapters: [
      { paragraphs: [paragraph('第一行。'), paragraph('第二行前半。')] },
      { paragraphs: [
        paragraph('第二行后半。'),
        paragraph('第三行。'),
        paragraph('新的一组。'),
        paragraph('口播额外补充。'),
        paragraph('最后一行。'),
      ] },
    ],
  };
  applyTranscriptParagraphSpacing(
    transcript,
    '# 标题\r\n\r\n第一行。\r\n**第二行前半。**第二行后半。\r\n第三行。\r\n\r\n新的一组。\r\n最后一行。'
  );
  const paragraphs = transcript.chapters.flatMap((chapter) => chapter.paragraphs);
  assert.deepEqual(paragraphs.map((entry) => Boolean(entry.continuesPrevious)), [
    false, true, true, true, false, false, false,
  ]);
  assert.deepEqual(paragraphs[2].sentences, [{ text: '第二行后半。', start: 12, end: 13 }]);
});

test('formatSid pads numeric scene ids and keeps trailing letter', () => {
  assert.equal(formatSid('1'), '01');
  assert.equal(formatSid('09'), '09');
  assert.equal(formatSid('7E'), '07E');
});

test('splitSentences preserves ending punctuation and merges short tail fragments', () => {
  const sents = splitSentences('第一句说完！第二句继续。好');
  assert.deepEqual(sents, ['第一句说完！', '第二句继续。好']);
  assert.deepEqual(splitSentences('他说：“你好。”下一句。'), ['他说：“你好。”', '下一句。']);
});

test('parsePodcastScript parses scenes, ignores quotes/blank lines, stops at ## 相对', () => {
  const md = `## S01 开场
> 这是导演注释，应该被忽略。
第一段第一句。第一段第二句。

第二段第一句！

---

## S02E 尾声
收尾一句话。

## 相对时间参考
不应该被解析。
`;
  const scenes = parsePodcastScript(md);
  assert.equal(scenes.length, 2);
  assert.equal(scenes[0].sid, 'S01');
  assert.equal(scenes[0].title, '开场');
  assert.equal(scenes[0].paragraphs.length, 2);
  assert.deepEqual(scenes[0].paragraphs[0].sentences, ['第一段第一句。', '第一段第二句。']);
  assert.equal(scenes[1].sid, 'S02E');
});

test('lintScriptForTTS flags markdown tables and code blocks', () => {
  const md = `## S01 测试
\`\`\`js
console.log(1);
\`\`\`
| 列A | 列B |
`;
  const report = lintScriptForTTS(md);
  assert.ok(report.issues.some((i) => i.level === 'error' && i.message.includes('代码块')));
  assert.ok(report.issues.some((i) => i.level === 'error' && i.message.includes('表格')));
});

test('buildContinuousScript converts plain article without scene headers into valid TTS script', () => {
  const article = `# 文章标题

这是第一段第一句。这是第一段第二句！

这是第二段内容，包含**加粗重点**和[参考链接](https://being.net.ai)。
`;
  const script = buildContinuousScript(article);
  const report = lintScriptForTTS(script);
  assert.equal(report.issues.filter((i) => i.level === 'error').length, 0);
  assert.equal(report.scenesCount, 1);
  assert.equal(report.sentencesCount, 3);
  const scenes = parsePodcastScript(script);
  assert.equal(scenes[0].paragraphs.length, 2);
  assert.ok(!scenes[0].paragraphs[1].sentences[0].includes('**'));
});

test('buildContinuousScript splits long articles into transparent chunks at sentence boundaries', () => {
  const s1 = '第一段话用来验证连续文章无感自动分块不会丢句或截断任何标点符号。';
  const s2 = '第二句话接续推进并在超过上限时自动迁移到下一个内部合成块之中。';
  const s3 = '第三句话确认所有句子在分块完成后仍然可以精确汇总并对齐时间轴。';
  const script = buildContinuousScript(`${s1}${s2}${s3}`, { maxChunkChars: 45 });
  const scenes = parsePodcastScript(script);
  assert.equal(scenes.length, 3);
  assert.equal(scenes[0].sid, 'S01');
  assert.equal(scenes[1].sid, 'S02');
  assert.equal(scenes[2].sid, 'S03');
  const allSents = scenes.flatMap((sc) => sc.paragraphs.flatMap((p) => p.sentences));
  assert.deepEqual(allSents, [s1, s2, s3]);
});

test('buildEpisodeTranscript computes cumulative chapter, sentence, and word offsets', () => {
  const scenes = parsePodcastScript(`## S01 第一章
第一句话。第二句话。

## S02 第二章
第三句话。
`);
  const res = buildEpisodeTranscript({
    slug: 'test-ep',
    scenes,
    introPad: 2.0,
    sceneGap: 1.5,
    outroPad: 3.0,
    sceneFiles: [
      {
        sid: 'S01',
        durationSec: 5.0,
        meta: [
          { text: '第一句话。', start: 0.3, end: 2.0 },
          { text: '第二句话。', start: 2.3, end: 4.5 },
        ],
        words: [
          { word: '第一', start: 0.3, end: 0.9 },
          { word: '第二', start: 2.3, end: 3.0 },
        ],
      },
      {
        sid: 'S02',
        durationSec: 4.0,
        meta: [{ text: '第三句话。', start: 0.2, end: 3.2 }],
        words: [{ word: '第三', start: 0.2, end: 1.0 }],
      },
    ],
  });

  // Total = 2.0 (intro) + 5.0 (S01) + 1.5 (gap) + 4.0 (S02) + 3.0 (outro) = 15.5
  assert.equal(res.totalDurationSec, 15.5);
  assert.equal(res.chaptersCount, 2);
  assert.equal(res.sentenceCount, 3);
  assert.equal(res.wordCount, 15);
  assert.equal(res.transcript.chapters[0].start, 2.0);
  assert.equal(res.transcript.chapters[1].start, 8.5);
  assert.equal(res.transcript.chapters[1].paragraphs[0].sentences[0].start, 8.7);
  assert.equal(res.transcript.chapters[1].paragraphs[0].sentences[0].words[0].s, 8.7);
  for (const ch of res.transcript.chapters) {
    for (const p of ch.paragraphs) {
      for (const s of p.sentences) {
        assert.equal(s.words.map((w) => w.w).join(''), s.text);
      }
    }
  }
});

test('alignWordsToSentenceText strips Whisper hallucinations, corrupted punctuation, and preserves monotonic timing', () => {
  const sent1 = '这里的「快」，不只是能力又提高了多少。';
  const raw1 = [
    { word: '这里', start: 1.0, end: 1.3 },
    { word: '的', start: 1.3, end: 1.4 },
    { word: '快，', start: 1.4, end: 1.7 },
    { word: 'Ｂ', start: 1.7, end: 1.8 },
    { word: '不只是', start: 1.9, end: 2.3 },
    { word: '能力', start: 2.3, end: 2.6 },
    { word: '又', start: 2.6, end: 2.75 },
    { word: '提高', start: 2.75, end: 3.1 },
    { word: '了', start: 3.1, end: 3.2 },
    { word: '多少，', start: 3.2, end: 3.6 },
    { word: '明', start: 3.6, end: 3.6 },
    { word: '镜', start: 3.6, end: 3.6 },
    { word: '需要', start: 3.6, end: 3.62 },
    { word: '您的支持', start: 3.62, end: 3.65 },
  ];
  const aligned1 = alignWordsToSentenceText(sent1, raw1, {
    start: 1.0,
    end: 3.7,
    sceneOffset: 5.0,
  });
  assert.equal(aligned1.map((t) => t.w).join(''), sent1);
  let prev = 5.0;
  for (const tok of aligned1) {
    assert.ok(tok.s >= prev - 1e-6 && tok.e >= tok.s && tok.e <= 8.7 + 1e-6);
    prev = tok.s;
  }

  const sent2 = '我做现在这些事情，确实有乐趣。';
  const raw2 = [
    { word: '我说', start: 10.0, end: 10.4 },
    { word: '现在', start: 10.4, end: 10.8 },
    { word: '这些', start: 10.8, end: 11.2 },
    { word: '事情﹌', start: 11.2, end: 11.7 },
    { word: '确实', start: 11.8, end: 12.2 },
    { word: '有', start: 12.2, end: 12.4 },
    { word: '乐趣，', start: 12.4, end: 12.9 },
    { word: '优优独播剧场', start: 12.95, end: 13.0 },
  ];
  const aligned2 = alignWordsToSentenceText(sent2, raw2, {
    start: 10.0,
    end: 13.0,
    sceneOffset: 0,
  });
  assert.equal(aligned2.map((t) => t.w).join(''), sent2);
  let prev2 = 10.0;
  for (const tok of aligned2) {
    assert.ok(tok.s >= prev2 - 1e-6 && tok.e >= tok.s && tok.e <= 13.0 + 1e-6);
    prev2 = tok.s;
  }
});

test('writePcmWav and readWavDurationSec roundtrip matches exact sample duration', () => {
  const tmpFile = path.join(os.tmpdir(), `being-podcast-test-${Date.now()}.wav`);
  const sr = 22050;
  const samples = new Float32Array(sr * 2); // exactly 2.0 seconds
  writePcmWav(tmpFile, samples, sr);
  try {
    const dur = readWavDurationSec(tmpFile);
    assert.equal(dur, 2.0);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('buildSloganScriptMarkdown formats intro and outro as S01/S02 scenes', () => {
  const md = buildSloganScriptMarkdown(
    '欢迎收听 Being 的声场。',
    '感谢收听，我是 Being，期待下篇再遇，一起探索 AI 时代的乐趣。'
  );
  const scenes = parsePodcastScript(md);
  assert.equal(scenes.length, 2);
  assert.equal(scenes[0].sid, 'S01');
  assert.equal(scenes[0].paragraphs[0].sentences[0], '欢迎收听 Being 的声场。');
  assert.equal(scenes[1].sid, 'S02');
  assert.equal(
    scenes[1].paragraphs[0].sentences[0],
    '感谢收听，我是 Being，期待下篇再遇，一起探索 AI 时代的乐趣。'
  );
});

test('buildEpisodeTranscript shifts chapter/word offsets by intro & outro slogan durations', () => {
  const scenes = parsePodcastScript(`## S01 正文
第一句话。
`);
  const res = buildEpisodeTranscript({
    slug: 'ep-slogan-test',
    scenes,
    introPad: 2.5,
    sceneGap: 1.2,
    outroPad: 4.0,
    introSloganDurationSec: 3.2,
    outroSloganDurationSec: 6.5,
    sloganGap: 0.8,
    sceneFiles: [
      {
        sid: 'S01',
        durationSec: 5.0,
        meta: [{ text: '第一句话。', start: 0.2, end: 2.1 }],
        words: [{ word: '第一', start: 0.2, end: 0.9 }],
      },
    ],
  });

  // introOffset = 2.5 + 3.2 + 0.8 = 6.5; total = 6.5 + 5.0 + 0.8 + 6.5 + 4.0 = 22.8
  assert.equal(res.introOffsetSec, 6.5);
  assert.equal(res.totalDurationSec, 22.8);
  assert.equal(res.transcript.chapters[0].start, 6.5);
  assert.equal(res.transcript.chapters[0].paragraphs[0].sentences[0].start, 6.7);
  assert.equal(res.transcript.chapters[0].paragraphs[0].sentences[0].words[0].s, 6.7);
});

test('buildBgmLoopFilter uses asplit+acrossfade for short BGM and atrim only for long BGM', () => {
  const shortParts = buildBgmLoopFilter({
    inputIndex: 3,
    bgmDurationSec: 12.0,
    totalDurationSec: 25.0,
    crossfadeSec: 3.0,
  });
  const shortJoined = shortParts.join(';');
  assert.ok(shortJoined.includes('asplit=3'));
  assert.ok(shortJoined.includes('acrossfade=d=3.000:c1=tri:c2=tri'));
  assert.ok(!shortJoined.includes('-stream_loop'));

  const longParts = buildBgmLoopFilter({
    inputIndex: 1,
    bgmDurationSec: 60.0,
    totalDurationSec: 25.0,
    crossfadeSec: 3.0,
  });
  assert.equal(longParts.length, 2);
  assert.ok(!longParts.join(';').includes('acrossfade'));
});

test('buildFfmpegArgs splices intro/outro slogans and avoids -stream_loop when bgmDurationSec is known', () => {
  const ffArgs = buildFfmpegArgs({
    sceneWavPaths: ['/tmp/S01.wav'],
    bgmPath: '/tmp/bgm.mp3',
    bgmDurationSec: 15.0,
    introSloganPath: '/tmp/intro.wav',
    outroSloganPath: '/tmp/outro.wav',
    sloganGap: 0.8,
    outAudioPath: '/tmp/audio.mp3',
    introPad: 2.5,
    sceneGap: 1.2,
    outroPad: 4.0,
    bgmVol: 0.22,
    totalDurationSec: 40.0,
    bitrate: '128k',
  });
  assert.ok(!ffArgs.includes('-stream_loop'));
  const fcIdx = ffArgs.indexOf('-filter_complex');
  assert.ok(fcIdx !== -1);
  const fc = ffArgs[fcIdx + 1];
  assert.ok(
    fc.includes('[pad_in][intro_slogan][gap_intro_slogan][v0][gap_outro_slogan][outro_slogan][pad_out]concat=n=7')
  );
  assert.ok(fc.includes('acrossfade=d=3.000:c1=tri:c2=tri'));
});

test('buildCatalogEpisode emits themeSong when dist file exists and warns cleanly on empty summary', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-sync-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), Buffer.alloc(16));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');
    fs.writeFileSync(path.join(tmpDir, 'cover.png'), Buffer.alloc(8));
    fs.writeFileSync(path.join(tmpDir, 'theme-song.mp3'), Buffer.alloc(32));

    const warnings = [];
    const item = buildCatalogEpisode(
      {
        slug: 'ep-01-test',
        episodeNumber: 1,
        title: '测试标题',
        column: 'human-society',
        summary: '',
        publishedAt: '2026-11-28',
        durationSec: 120,
        chapterCount: 2,
        isDemo: false,
        themeSong: {
          title: '乐观那一步',
          styleTags: 'indie folk',
          lyrics: '[Verse 1]\n测试',
          durationSec: 219.88,
          sunoUrl: 'https://suno.com/song/test',
        },
        files: {
          audio: 'audio.mp3',
          cover: 'cover.png',
          transcript: 'transcript.json',
          themeSong: 'theme-song.mp3',
        },
      },
      {
        distDir: tmpDir,
        mediaPrefix: 'https://cdn.example.com',
        warn: (msg) => warnings.push(msg),
      }
    );

    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('导语 summary 为空'));
    assert.equal(item.themeSong.title, '乐观那一步');
    assert.equal(item.themeSong.audioUrl, 'https://cdn.example.com/media/ep-01-test/theme-song.mp3');
    assert.equal(item.themeSong.audioBytes, 32);

    fs.rmSync(path.join(tmpDir, 'theme-song.mp3'));
    const noSongItem = buildCatalogEpisode(
      {
        slug: 'ep-02-test',
        episodeNumber: 2,
        title: '无曲测试',
        column: 'tech-philosophy',
        summary: '一段导语。',
        publishedAt: '2026-11-28',
        durationSec: 60,
        chapterCount: 1,
        isDemo: false,
        files: {
          audio: 'audio.mp3',
          cover: 'cover.png',
          transcript: 'transcript.json',
        },
      },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(noSongItem.themeSong, undefined);

    const metaOnlyItem = buildCatalogEpisode(
      {
        slug: 'ep-03-meta-only',
        episodeNumber: 3,
        title: '仅有歌词元数据测试',
        column: 'human-society',
        summary: '一段导语。',
        publishedAt: '2026-11-29',
        durationSec: 60,
        chapterCount: 1,
        isDemo: false,
        themeSong: {
          title: '乐观那一步',
          styleTags: 'indie folk',
          lyrics: '[Verse 1]\n测试歌词',
          durationSec: 219.88,
          sunoUrl: 'https://suno.com/song/test',
        },
        files: {
          audio: 'audio.mp3',
          cover: 'cover.png',
          transcript: 'transcript.json',
        },
      },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(metaOnlyItem.themeSong.title, '乐观那一步');
    assert.equal(metaOnlyItem.themeSong.audioUrl, '');
    assert.equal(metaOnlyItem.themeSong.audioBytes, 0);
    assert.equal(metaOnlyItem.themeSong.lyrics, '[Verse 1]\n测试歌词');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildCatalogEpisode only publishes lyric timings for the matching recording', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-lyrics-'));
  try {
    const recording = Buffer.from('test recording');
    const audioPath = path.join(tmpDir, 'theme-song.mp3');
    const lyricTimelinePath = path.join(tmpDir, 'theme-song-timeline.json');
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), recording);
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');
    fs.writeFileSync(audioPath, recording);
    const timeline = {
      audioSha256: createHash('sha256').update(recording).digest('hex'),
      lyrics: '[Verse 1]\r\n第一行\r\n\r\n[Chorus]\r\n第二行',
      lyricTimings: [[2, 5], [8, 10]],
    };
    const warnings = [];
    const ep = {
      slug: 'test-lyrics',
      title: '测试',
      summary: '测试简介。',
      files: { themeSong: 'theme-song.mp3' },
      themeSong: { lyrics: '静态歌词', durationSec: 12 },
    };
    const publish = () => buildCatalogEpisode(ep, {
      distDir: tmpDir, lyricTimelinePath, warn: (msg) => warnings.push(msg),
    }).themeSong;

    assert.equal(publish().lyricTimings, undefined);
    fs.writeFileSync(lyricTimelinePath, JSON.stringify(timeline));
    assert.equal(publish().lyrics, timeline.lyrics);
    assert.deepEqual(publish().lyricTimings, timeline.lyricTimings);
    assert.deepEqual(warnings, []);

    for (const lyricTimings of [[[2, 5]], [[2, 5], [4, 8]], [[2, 5], [8, 13]]]) {
      fs.writeFileSync(lyricTimelinePath, JSON.stringify({ ...timeline, lyricTimings }));
      const invalid = publish();
      assert.equal(invalid.lyrics, ep.themeSong.lyrics);
      assert.equal(invalid.lyricTimings, undefined);
    }
    assert.equal(warnings.length, 3);
    fs.writeFileSync(lyricTimelinePath, JSON.stringify(timeline));
    fs.writeFileSync(audioPath, 'alternate recording');
    const changed = publish();
    assert.equal(changed.lyrics, ep.themeSong.lyrics);
    assert.equal(changed.lyricTimings, undefined);
    assert.match(warnings.at(-1), /SHA-256/);

    fs.rmSync(audioPath);
    const missing = publish();
    assert.equal(missing.audioUrl, '');
    assert.equal(missing.lyricTimings, undefined);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('findAssetThemeSong returns metadata even when no theme-song audio file exists', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-assets-'));
  try {
    assert.equal(findAssetThemeSong(tmpDir), null);
    const metaPath = path.join(tmpDir, 'theme-song.json');
    fs.writeFileSync(
      metaPath,
      JSON.stringify({ title: '乐观那一步', lyrics: '[Verse 1]\n一行歌词' }),
      'utf8'
    );
    const found = findAssetThemeSong(tmpDir);
    assert.equal(found.audioPath, null);
    assert.equal(found.ext, null);
    assert.equal(found.metaPath, metaPath);
    assert.equal(found.meta.title, '乐观那一步');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildContinuousScript and parsePodcastScript preserve single-newline Feishu paragraphs without joining', () => {
  const feishuStyleMd = `# 文章标题

第一段独立成行。
第二段紧接在单换行之后，包含第一句。包含第二句。
第三段也只是单换行分隔。
`;
  const script = buildContinuousScript(feishuStyleMd);
  assert.ok(!script.includes('。 第二段'));
  const scenes = parsePodcastScript(script);
  assert.equal(scenes.length, 1);
  assert.equal(scenes[0].paragraphs.length, 3);
  assert.deepEqual(scenes[0].paragraphs[0].sentences, ['第一段独立成行。']);
  assert.deepEqual(scenes[0].paragraphs[1].sentences, [
    '第二段紧接在单换行之后，包含第一句。',
    '包含第二句。',
  ]);
  assert.deepEqual(scenes[0].paragraphs[2].sentences, ['第三段也只是单换行分隔。']);

  const compactScene = `## S01 正文
第一行独立段落。
第二行独立段落。
`;
  const parsedCompact = parsePodcastScript(compactScene);
  assert.equal(parsedCompact.length, 1);
  assert.equal(parsedCompact[0].paragraphs.length, 2);
});

test('resolvePodcastTtsConfig reads tts section from site.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-tts-cfg-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'audio'), { recursive: true });
    const wavPath = path.join(tmpDir, 'audio', 'ref.wav');
    const txtPath = path.join(tmpDir, 'audio', 'ref.txt');
    fs.writeFileSync(wavPath, Buffer.alloc(8));
    fs.writeFileSync(txtPath, '参考文本。\n', 'utf8');
    fs.writeFileSync(
      path.join(tmpDir, 'site.json'),
      JSON.stringify({
        tts: {
          refAudio: 'audio/ref.wav',
          refTextFile: 'audio/ref.txt',
          targetRate: 0,
        },
      }),
      'utf8'
    );
    const cfg = resolvePodcastTtsConfig(tmpDir);
    assert.equal(cfg.refAudioPath, wavPath);
    assert.equal(cfg.refTextFilePath, txtPath);
    assert.equal(cfg.targetRate, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('resolveEpisodeColumn handles empty columns config and multi-column validation', () => {
  const warnings = [];
  assert.equal(resolveEpisodeColumn('', [], (msg) => warnings.push(msg)), '');
  assert.equal(warnings.length, 0);

  assert.equal(resolveEpisodeColumn('human-society', [], (msg) => warnings.push(msg)), '');
  assert.equal(warnings.length, 1);
  assert.ok(warnings[0].includes('未启用多专栏'));

  const cols = [{ id: 'a' }, { id: 'b' }];
  assert.equal(resolveEpisodeColumn('', cols), 'a');
  assert.equal(resolveEpisodeColumn('b', cols), 'b');
  assert.throws(() => resolveEpisodeColumn('unknown', cols), /未知专栏/);
});

test('buildCatalogEpisode emits empty string when episode column is missing or empty', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-empty-col-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), Buffer.alloc(16));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');

    const item = buildCatalogEpisode(
      {
        slug: 'ep-empty-col',
        episodeNumber: 1,
        title: '无专栏单集',
        publishedAt: '2026-12-06',
        durationSec: 60,
        chapterCount: 1,
        summary: '导语。',
        files: { audio: 'audio.mp3', transcript: 'transcript.json' },
      },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(item.column, '');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('copyEpisodeWebFiles only copies web media files and skips local video exports', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-copy-web-'));
  try {
    const srcDir = path.join(tmpDir, 'src');
    const destDir = path.join(tmpDir, 'dest');
    fs.mkdirSync(srcDir, { recursive: true });
    for (const name of [
      'audio.mp3',
      'transcript.json',
      'cover.png',
      'theme-song.mp3',
      'article-video.mp4',
      'theme-song-video.mp4',
    ]) {
      fs.writeFileSync(path.join(srcDir, name), Buffer.from(name));
    }

    const copied = copyEpisodeWebFiles(
      {
        files: {
          audio: 'audio.mp3',
          transcript: 'transcript.json',
          cover: 'cover.png',
          themeSong: 'theme-song.mp3',
        },
      },
      srcDir,
      destDir
    );

    assert.deepEqual(copied.sort(), ['audio.mp3', 'cover.png', 'theme-song.mp3', 'transcript.json']);
    assert.deepEqual(fs.readdirSync(destDir).sort(), ['audio.mp3', 'cover.png', 'theme-song.mp3', 'transcript.json']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('resolveMixTimings prioritizes CLI flags over episode.json mixOptions and defaults', () => {
  assert.deepEqual(
    resolveMixTimings(
      { introPad: 2.5, introPadSet: false, sceneGap: 1.2, sceneGapSet: false, outroPad: 4.0, outroPadSet: false, sloganGap: 0.8, sloganGapSet: false },
      { sceneGap: 0, sloganGap: 0.3 },
      0.8
    ),
    { introPad: 2.5, sceneGap: 0, outroPad: 4.0, sloganGap: 0.3 }
  );

  assert.deepEqual(
    resolveMixTimings(
      { introPad: 1.0, introPadSet: true, sceneGap: 0.6, sceneGapSet: true, outroPad: 2.0, outroPadSet: true, sloganGap: 0.5, sloganGapSet: true },
      { introPad: 3.0, sceneGap: 0, outroPad: 5.0, sloganGap: 0.3 },
      0.8
    ),
    { introPad: 1.0, sceneGap: 0.6, outroPad: 2.0, sloganGap: 0.5 }
  );

  assert.deepEqual(resolveMixTimings({}, null, 0.9), {
    introPad: 2.5,
    sceneGap: 1.2,
    outroPad: 4.0,
    sloganGap: 0.9,
  });
});
