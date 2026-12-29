import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildSmoothDuckEnvelope,
  locateTextRangeInScene,
  makeWarmRoomIrStereo,
  mixDuckedSongWithEcho,
  parseInsertList,
  readPcm16Wav,
  snapSpeechBoundaries,
  writePcm16Wav,
} from '../add-spoken-echo.mjs';
import {
  buildAnalyticsSummary,
  formatAnalyticsReport,
  formatAuthHelpMessage,
  parseAnalyticsArgs,
  renderAnalyticsHtmlReport,
  resolveReportHtmlPath,
} from '../analytics-report.mjs';
import {
  alignLyricsToAsrWords,
  extractLyricLines,
  validateLyricTimeline,
} from '../align-theme-song.mjs';
import { buildSloganScriptMarkdown } from '../build-slogans.mjs';
import { optimizeAudioFile } from '../lib/audio-optimize.mjs';
import { runArchGates } from '../lib/arch-gates.mjs';
import { runDeployPreflight, validateHeadersContent } from '../lib/deploy-preflight.mjs';
import {
  injectCloudflareAnalytics,
  normalizeCfAnalyticsToken,
  renderEpisodeStaticHtml,
} from '../lib/episode-html.mjs';
import {
  CORE_RECENT_EPISODES,
  buildEditorialChunksCss,
  buildUnicodeRangeCss,
  buildWebFonts,
  collectCoreSiteCharacters,
  collectSiteCharacterProfile,
  collectSiteCharacters,
  computeCharsHash,
  partitionExtraCharacters,
  stripSourceComments,
} from '../lib/font-optimize.mjs';
import { generateEpisodeOgImage } from '../lib/og-image.mjs';
import { resolveEpisodeColumn, resolvePodcastTtsConfig } from '../lib/paths.mjs';
import {
  buildBgmLoopFilter,
  buildFfmpegArgs,
  countBgmLoopCopies,
  findAssetThemeSong,
  parseArgs as parseMixArgs,
  resolveMixTimings,
  resolveVoiceMasterOptions,
} from '../mix-episode.mjs';
import {
  applyTranscriptParagraphSpacing,
  buildContinuousScript,
  formatSid,
  lintScriptForTTS,
  parsePodcastScript,
  splitSentences,
} from '../lib/script-parser.mjs';
import { alignWordsToSentenceText, buildEpisodeTranscript } from '../lib/timeline.mjs';
import {
  DEFAULT_VOICE_MASTER_OPTIONS,
  MAX_TOTAL_BOOST_DB,
  MIN_AUDIBLE_RMS,
  findSubPartSpans,
  lookaheadLimit,
  masterSceneSamples,
  masterSceneWavFile,
  masterSentenceSamples,
  measureRelativeGatedLufs,
} from '../lib/voice-master.mjs';
import { readPcm16MonoWav, readWavDurationSec, writePcmWav } from '../lib/wav-utils.mjs';
import { formatFeishuTimestamp } from '../pull-feishu.mjs';
import {
  SYNC_CACHE_VERSION,
  buildCatalogEpisode,
  buildRssXml,
  computeEpisodeMediaVersions,
  copyEpisodeWebFiles,
  extractSignatureLyricLine,
  extractTempoLabel,
  loadSyncCache,
  prepareEpisodeWebFiles,
  saveSyncCache,
  writeEpisodeLyricsFile,
  writeEpisodeOgImageFile,
} from '../sync-site.mjs';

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

test('buildBgmLoopFilter uses independent inputs with acrossfade for short BGM and atrim only for long BGM', () => {
  assert.equal(countBgmLoopCopies({ bgmDurationSec: 12.0, totalDurationSec: 25.0, crossfadeSec: 3.0 }), 3);
  const shortParts = buildBgmLoopFilter({
    inputIndices: [3, 4, 5],
    bgmDurationSec: 12.0,
    totalDurationSec: 25.0,
    crossfadeSec: 3.0,
  });
  const shortJoined = shortParts.join(';');
  assert.ok(!shortJoined.includes('asplit='));
  assert.ok(shortJoined.includes('[3:a]'));
  assert.ok(shortJoined.includes('[4:a]'));
  assert.ok(shortJoined.includes('[5:a]'));
  assert.ok(shortJoined.includes('acrossfade=d=3.000:c1=tri:c2=tri'));
  assert.ok(!shortJoined.includes('-stream_loop'));

  assert.throws(
    () => buildBgmLoopFilter({ inputIndex: 3, bgmDurationSec: 12.0, totalDurationSec: 25.0, crossfadeSec: 3.0 }),
    /独立 BGM 输入索引/
  );

  const longParts = buildBgmLoopFilter({
    inputIndex: 1,
    bgmDurationSec: 60.0,
    totalDurationSec: 25.0,
    crossfadeSec: 3.0,
  });
  assert.equal(longParts.length, 2);
  assert.ok(!longParts.join(';').includes('acrossfade'));
});

test('buildFfmpegArgs splices intro/outro slogans, passes separate BGM inputs, and uses smooth RMS ducking', () => {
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
    bgmVol: 0.17,
    totalDurationSec: 40.0,
    bitrate: '128k',
  });
  assert.ok(!ffArgs.includes('-stream_loop'));
  const bgmInputCount = ffArgs.filter((arg) => arg === '/tmp/bgm.mp3').length;
  assert.equal(bgmInputCount, 4);
  const fcIdx = ffArgs.indexOf('-filter_complex');
  assert.ok(fcIdx !== -1);
  const fc = ffArgs[fcIdx + 1];
  assert.ok(
    fc.includes('[pad_in][intro_slogan][gap_intro_slogan][v0][gap_outro_slogan][outro_slogan][pad_out]concat=n=7')
  );
  assert.ok(fc.includes('acrossfade=d=3.000:c1=tri:c2=tri'));
  assert.ok(!fc.includes('[bgm_norm]asplit='));
  assert.ok(fc.includes('sidechaincompress=threshold=0.035:ratio=2.2:knee=6:attack=200:release=3500:detection=rms:makeup=1'));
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

test('prepareEpisodeWebFiles transcodes raster cover to <=768px WebP and precomputes coverPalette', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-cover-opt-'));
  try {
    const srcDir = path.join(tmpDir, 'src');
    const destDir = path.join(tmpDir, 'dest');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, 'audio.mp3'), Buffer.alloc(16));
    fs.writeFileSync(path.join(srcDir, 'transcript.json'), '{}');

    const srcCover = path.join(srcDir, 'cover.png');
    execFileSync('python', [
      '-c',
      `import random
from PIL import Image
rng = random.Random(42)
w = h = 1024
buf = bytearray(w * h * 3)
idx = 0
for y in range(h):
    base_r = 48 + (y * 140) // h
    base_g = 88 + (y * 80) // h
    for x in range(w):
        base_b = 110 + (x * 110) // w
        n = rng.randint(-12, 12)
        buf[idx] = max(0, min(255, base_r + n))
        buf[idx + 1] = max(0, min(255, base_g + n))
        buf[idx + 2] = max(0, min(255, base_b + n))
        idx += 3
Image.frombytes('RGB', (w, h), bytes(buf)).save(r'''${srcCover}''', format='PNG')`,
    ]);

    const ep = {
      slug: 'ep-webp-test',
      episodeNumber: 9,
      title: '封面优化测试',
      summary: '测试 WebP 缩放与色板提取。',
      publishedAt: '2026-12-07',
      durationSec: 60,
      chapterCount: 1,
      files: {
        audio: 'audio.mp3',
        transcript: 'transcript.json',
        cover: 'cover.png',
      },
    };

    const prepared = prepareEpisodeWebFiles(ep, srcDir, destDir);
    assert.equal(prepared.coverFile, 'cover.webp');
    assert.equal(prepared.coverSmFile, 'cover-sm.webp');
    assert.equal(prepared.coverHdFile, 'cover-hd.webp');
    assert.ok(prepared.copied.includes('cover.webp'));
    assert.ok(prepared.copied.includes('cover-sm.webp'));
    assert.ok(prepared.copied.includes('cover-hd.webp'));
    assert.ok(!fs.existsSync(path.join(destDir, 'cover.png')));

    const webpPath = path.join(destDir, 'cover.webp');
    const smWebpPath = path.join(destDir, 'cover-sm.webp');
    const hdWebpPath = path.join(destDir, 'cover-hd.webp');
    assert.ok(fs.existsSync(webpPath));
    assert.ok(fs.existsSync(smWebpPath));
    assert.ok(fs.existsSync(hdWebpPath));
    const webpBuf = fs.readFileSync(webpPath);
    const smWebpBuf = fs.readFileSync(smWebpPath);
    const hdWebpBuf = fs.readFileSync(hdWebpPath);
    assert.equal(webpBuf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(webpBuf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.equal(smWebpBuf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(smWebpBuf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.equal(hdWebpBuf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(hdWebpBuf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(smWebpBuf.length < webpBuf.length);
    assert.ok(webpBuf.length < fs.statSync(srcCover).size);

    assert.ok(prepared.coverPalette);
    assert.equal(prepared.coverPalette.primary.length, 3);
    assert.equal(prepared.coverPalette.secondary.length, 3);

    const catalogItem = buildCatalogEpisode(ep, {
      distDir: srcDir,
      coverFileOverride: prepared.coverFile,
      coverSmFileOverride: prepared.coverSmFile,
      coverHdFileOverride: prepared.coverHdFile,
      coverPalette: prepared.coverPalette,
      warn: () => {},
    });
    assert.equal(catalogItem.coverUrl, '/media/ep-webp-test/cover.webp');
    assert.equal(catalogItem.coverSmUrl, '/media/ep-webp-test/cover-sm.webp');
    assert.equal(catalogItem.coverHdUrl, '/media/ep-webp-test/cover-hd.webp');
    assert.deepEqual(catalogItem.coverPalette, prepared.coverPalette);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('optimizeAudioFile degrades cleanly on mock bytes and buildCatalogEpisode applies audioBytesOverride', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-audio-opt-'));
  try {
    const mockMp3 = path.join(tmpDir, 'audio.mp3');
    const outMp3 = path.join(tmpDir, 'out.mp3');
    fs.writeFileSync(mockMp3, Buffer.alloc(64));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');
    fs.writeFileSync(path.join(tmpDir, 'theme-song.mp3'), Buffer.alloc(128));

    assert.equal(optimizeAudioFile(mockMp3, outMp3), null);
    assert.ok(!fs.existsSync(outMp3));

    const item = buildCatalogEpisode(
      {
        slug: 'ep-audio-override',
        episodeNumber: 10,
        title: '音频字节覆盖测试',
        summary: '测试字节数覆盖。',
        publishedAt: '2026-12-07',
        durationSec: 120,
        chapterCount: 1,
        files: {
          audio: 'audio.mp3',
          transcript: 'transcript.json',
          themeSong: 'theme-song.mp3',
        },
        themeSong: {
          title: '配套曲目',
          durationSec: 180,
        },
      },
      {
        distDir: tmpDir,
        audioBytesOverride: 321000,
        themeSongBytesOverride: 654000,
        warn: () => {},
      }
    );
    assert.equal(item.audioBytes, 321000);
    assert.equal(item.themeSong.audioBytes, 654000);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('prepareEpisodeWebFiles minifies transcript.json and versions transcriptUrl with hash', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-tr-ver-'));
  try {
    const srcDir = path.join(tmpDir, 'src');
    const destDir = path.join(tmpDir, 'dest');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, 'audio.mp3'), Buffer.alloc(16));
    const prettyTranscript = JSON.stringify(
      {
        slug: 'ep-tr-ver',
        durationSec: 12,
        chapters: [{ id: 'S01', title: '正文', start: 0, end: 12, paragraphs: [] }],
      },
      null,
      2
    );
    fs.writeFileSync(path.join(srcDir, 'transcript.json'), prettyTranscript, 'utf8');

    const ep = {
      slug: 'ep-tr-ver',
      episodeNumber: 11,
      title: '字幕缓存版本测试',
      summary: '测试压缩与哈希版本号。',
      publishedAt: '2026-12-13',
      durationSec: 12,
      chapterCount: 1,
      files: { audio: 'audio.mp3', transcript: 'transcript.json' },
    };

    const prepared = prepareEpisodeWebFiles(ep, srcDir, destDir);
    const outText = fs.readFileSync(path.join(destDir, 'transcript.json'), 'utf8');
    assert.ok(outText.length < prettyTranscript.length);
    assert.ok(!outText.includes('\n'));
    assert.match(prepared.mediaVersions.transcript, /^[0-9a-f]{8}$/);

    const catalogItem = buildCatalogEpisode(ep, {
      distDir: srcDir,
      mediaVersions: prepared.mediaVersions,
      warn: () => {},
    });
    assert.equal(
      catalogItem.transcriptUrl,
      `/media/ep-tr-ver/transcript.json?v=${prepared.mediaVersions.transcript}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('collectSiteCharacters and buildWebFonts package hashed self-hosted font manifest', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-fonts-'));
  try {
    const cfgDir = path.join(tmpDir, 'cfg-fonts');
    const outDir = path.join(tmpDir, 'out-fonts');
    const trPath = path.join(tmpDir, 'transcript.json');
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(path.join(cfgDir, 'ibm-plex-mono-latin-400.woff2'), Buffer.from('mock-400'));
    fs.writeFileSync(path.join(cfgDir, 'ibm-plex-mono-latin-500.woff2'), Buffer.from('mock-500'));
    fs.writeFileSync(
      path.join(cfgDir, 'cormorant-garamond-latin-500-normal.woff2'),
      Buffer.from('mock-lat-500')
    );
    fs.writeFileSync(
      path.join(cfgDir, 'cormorant-garamond-latin-600-normal.woff2'),
      Buffer.from('mock-lat-600')
    );
    fs.writeFileSync(
      trPath,
      JSON.stringify({ chapters: [{ title: '正文', paragraphs: [{ sentences: [{ text: '声场微光。' }] }] }] }),
      'utf8'
    );

    const chars = collectSiteCharacters({
      catalog: {
        site: { title: 'Being 声场' },
        columns: [],
        episodes: [{ title: '温柔期待', summary: '导语', themeSong: { title: '回响', lyrics: '晚风' } }],
      },
      transcriptPaths: [trPath],
      webSrcDir: path.join(tmpDir, 'missing-src'),
    });
    assert.ok(chars.includes('声') && chars.includes('微') && chars.includes('温') && chars.includes('晚'));

    const manifest = buildWebFonts({
      outFontsDir: outDir,
      chars,
      configFontsDir: cfgDir,
      editorialFontSource: null,
      warn: () => {},
    });
    // 全站已停用 IBM Plex Mono，不再产出多余等宽字体项
    assert.equal(manifest.mono.length, 0);
    assert.equal(manifest.charsHash, computeCharsHash(chars));
    assert.equal(manifest.expectedCharCount, Array.from(chars).length);
    assert.equal(manifest.editorialLatin.length, 2);
    assert.equal(manifest.editorialLatin[0].family, 'Being Editorial Latin');
    assert.match(
      manifest.editorialLatin[0].url,
      /^\/fonts\/cormorant-garamond-500\.[0-9a-f]{8}\.woff2$/
    );
    assert.equal(manifest.editorialLatin[0].unicodeRange, 'U+0020-007E, U+00C0-00FF');
    assert.ok(fs.existsSync(path.join(outDir, 'manifest.json')));

    // 若沿用的已有子集 charsHash / charCount 落后，则自动标记 stale: true 供门禁拦截
    fs.writeFileSync(path.join(outDir, 'noto-serif-sc.deadbeef.woff2'), Buffer.from('mock-cn'));
    fs.writeFileSync(
      path.join(outDir, 'manifest.json'),
      JSON.stringify({
        editorial: {
          family: 'Noto Serif SC',
          weight: '200 900',
          url: '/fonts/noto-serif-sc.deadbeef.woff2',
          bytes: 7,
          charCount: 10,
          charsHash: '00000000',
        },
        editorialLatin: [],
        mono: [],
      }),
      'utf8'
    );
    const staleManifest = buildWebFonts({
      outFontsDir: outDir,
      chars,
      configFontsDir: cfgDir,
      editorialFontSource: null,
      warn: () => {},
    });
    assert.equal(staleManifest.stale, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('alignLyricsToAsrWords handles repeated bilingual choruses, stretched intro words, and missed lines', () => {
  const lyrics = `[Verse 1]
晚风轻叩 半扇木窗
手里热茶 还微微烫

[Chorus]
愿独处时 听见回响
May the world stay soft and bright

[Verse 2]
一人坐着 自在刚好

[Chorus]
愿独处时 听见回响
May the world stay soft and bright`;

  assert.equal(extractLyricLines(lyrics).length, 7);

  const asrWords = [
    // Whisper stretches first vocal word across 12s harp intro
    { word: '晚风', start: 0.0, end: 13.8 },
    { word: '轻叩', start: 13.8, end: 14.9 },
    { word: '半扇', start: 15.0, end: 15.8 },
    { word: '木窗', start: 15.8, end: 16.7 },
    // Line 2 completely missed by ASR -> should interpolate cleanly before Chorus 1
    // Chorus 1 (starts around 25s)
    { word: '愿独处时', start: 25.0, end: 26.8 },
    { word: '听见回响', start: 26.9, end: 28.6 },
    { word: 'May', start: 29.0, end: 29.4 },
    { word: 'the', start: 29.4, end: 29.6 },
    { word: 'world', start: 29.6, end: 30.1 },
    { word: 'stay', start: 30.1, end: 30.6 },
    { word: 'soft', start: 30.6, end: 31.1 },
    { word: 'and', start: 31.1, end: 31.4 },
    { word: 'bright', start: 31.4, end: 32.2 },
    // Instrumental interlude 32.2s .. 48.0s, Verse 2 at 48s
    { word: '一人', start: 48.0, end: 49.0 },
    { word: '坐着', start: 49.0, end: 50.0 },
    { word: '自在刚好', start: 50.1, end: 51.8 },
    // Chorus 2 (starts around 58s)
    { word: '愿独处时', start: 58.0, end: 59.8 },
    { word: '听见回响', start: 59.9, end: 61.6 },
    { word: 'May', start: 62.0, end: 62.4 },
    { word: 'the', start: 62.4, end: 62.6 },
    { word: 'world', start: 62.6, end: 63.1 },
    { word: 'stay', start: 63.1, end: 63.6 },
    { word: 'soft', start: 63.6, end: 64.1 },
    { word: 'and', start: 64.1, end: 64.4 },
    { word: 'bright', start: 64.4, end: 65.4 },
  ];

  const aligned = alignLyricsToAsrWords({ lyrics, asrWords, durationSec: 80.0 });
  assert.equal(aligned.lyricTimings.length, 7);
  assert.equal(aligned.stats.anchoredLines, 6);
  assert.equal(aligned.stats.interpolatedLines, 1);

  // Stretched intro word should NOT pull line 0 start back to 0.0
  assert.ok(aligned.lyricTimings[0][0] >= 11.0 && aligned.lyricTimings[0][0] <= 13.8);
  // Chorus 1 and Chorus 2 must map to their distinct chronological slots
  assert.ok(aligned.lyricTimings[2][0] >= 24.5 && aligned.lyricTimings[2][1] <= 29.0);
  assert.ok(aligned.lyricTimings[5][0] >= 57.5 && aligned.lyricTimings[5][1] <= 62.0);
  // English line in Chorus 2 preserves outro silence after 65.4s
  assert.ok(aligned.lyricTimings[6][1] <= 66.0);

  const check = validateLyricTimeline(
    { audioSha256: 'abc123', lyrics, lyricTimings: aligned.lyricTimings },
    { audioSha256: 'abc123', durationSec: 80.0 }
  );
  assert.equal(check.ok, true);
  assert.equal(check.lineCount, 7);

  assert.throws(() => alignLyricsToAsrWords({ lyrics: '[Verse 1]\n\n', asrWords: [], durationSec: 30 }), /歌词文本为空/);
});

test('validateLyricTimeline rejects count mismatch, overlap, duration overflow, and hash drift', () => {
  const lyrics = '[Verse 1]\n第一行\n第二行';
  const okRes = validateLyricTimeline(
    { audioSha256: 'deadbeef', lyrics, lyricTimings: [[1.0, 3.0], [3.0, 5.0]] },
    { audioSha256: 'deadbeef', durationSec: 10 }
  );
  assert.equal(okRes.ok, true);

  const badCount = validateLyricTimeline(
    { audioSha256: 'deadbeef', lyrics, lyricTimings: [[1.0, 3.0]] },
    { audioSha256: 'deadbeef', durationSec: 10 }
  );
  assert.equal(badCount.ok, false);

  const badOverlapAndHash = validateLyricTimeline(
    { audioSha256: 'wrong', lyrics, lyricTimings: [[1.0, 4.0], [3.5, 11.0]] },
    { audioSha256: 'deadbeef', durationSec: 10 }
  );
  assert.equal(badOverlapAndHash.ok, false);
  assert.ok(badOverlapAndHash.errors.some((e) => e.includes('早于上一行')));
  assert.ok(badOverlapAndHash.errors.some((e) => e.includes('超过音频时长')));
  assert.ok(badOverlapAndHash.errors.some((e) => e.includes('audioSha256')));
});

test('formatFeishuTimestamp converts Feishu epoch seconds to fixed UTC+8 dates and rejects invalid values', () => {
  // 2026-12-09 17:23:43+08:00 -> epoch 1796808223
  assert.deepEqual(formatFeishuTimestamp('1796808223'), {
    publishedAt: '2026-12-09',
    createdAt: '2026-12-09T17:23:43+08:00',
  });
  // 2026-11-26 15:16:49+08:00 -> epoch 1795677409
  assert.deepEqual(formatFeishuTimestamp(1795677409), {
    publishedAt: '2026-11-26',
    createdAt: '2026-11-26T15:16:49+08:00',
  });
  assert.equal(formatFeishuTimestamp(''), null);
  assert.equal(formatFeishuTimestamp(0), null);
  assert.equal(formatFeishuTimestamp(-100), null);
  assert.equal(formatFeishuTimestamp('not-a-number'), null);
});

test('buildCatalogEpisode and buildRssXml propagate createdAt and fall back cleanly to publishedAt', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-created-at-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), Buffer.alloc(16));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');

    const withCreated = buildCatalogEpisode(
      {
        slug: 'ep-with-created',
        episodeNumber: 6,
        title: '带创建时间',
        summary: '导语。',
        publishedAt: '2026-12-09',
        createdAt: '2026-12-09T17:23:43+08:00',
        durationSec: 120,
        chapterCount: 1,
        files: { audio: 'audio.mp3', transcript: 'transcript.json' },
      },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(withCreated.createdAt, '2026-12-09T17:23:43+08:00');
    assert.equal(withCreated.publishedAt, '2026-12-09');

    const withoutCreated = buildCatalogEpisode(
      {
        slug: 'ep-without-created',
        episodeNumber: 5,
        title: '仅发布日期',
        summary: '导语。',
        publishedAt: '2026-12-08',
        durationSec: 120,
        chapterCount: 1,
        files: { audio: 'audio.mp3', transcript: 'transcript.json' },
      },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal('createdAt' in withoutCreated, false);

    const rss = buildRssXml({
      site: {
        title: 'Being 的世界',
        siteUrl: 'https://podcast.being.net.ai',
        description: 'desc',
        author: 'Being',
      },
      episodes: [withCreated, withoutCreated],
    });
    assert.ok(rss.includes(`<pubDate>${new Date('2026-12-09T17:23:43+08:00').toUTCString()}</pubDate>`));
    assert.ok(rss.includes(`<pubDate>${new Date('2026-12-08T08:00:00+08:00').toUTCString()}</pubDate>`));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildCatalogEpisode propagates valid coverSignatureCorner and omits missing or invalid values', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-sig-corner-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), Buffer.alloc(16));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{}');

    const base = {
      episodeNumber: 7,
      title: '角位测试',
      summary: '导语。',
      publishedAt: '2026-12-17',
      durationSec: 60,
      chapterCount: 1,
      files: { audio: 'audio.mp3', transcript: 'transcript.json' },
    };

    const leftEp = buildCatalogEpisode(
      { ...base, slug: 'ep-left', coverSignatureCorner: 'bottom-left' },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(leftEp.coverSignatureCorner, 'bottom-left');

    const rightEp = buildCatalogEpisode(
      { ...base, slug: 'ep-right', coverSignatureCorner: 'bottom-right' },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal(rightEp.coverSignatureCorner, 'bottom-right');

    const omittedEp = buildCatalogEpisode(
      { ...base, slug: 'ep-default' },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal('coverSignatureCorner' in omittedEp, false);

    const invalidEp = buildCatalogEpisode(
      { ...base, slug: 'ep-invalid', coverSignatureCorner: 'top-left' },
      { distDir: tmpDir, warn: () => {} }
    );
    assert.equal('coverSignatureCorner' in invalidEp, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('validateHeadersContent enforces real _headers layering and blocks Cloudflare detach regressions', () => {
  const realHeadersPath = path.resolve(import.meta.dirname, '../../web/public/_headers');
  const realCheck = validateHeadersContent(fs.readFileSync(realHeadersPath, 'utf8'));
  assert.equal(realCheck.ok, true, `真实 _headers 校验失败：${realCheck.errors.join('; ')}`);

  // 缺 ! Cache-Control 会与顶层/父级规则逗号拼接
  const missingDetach = validateHeadersContent(`/*
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/assets/404.html
  Cache-Control: no-store
`);
  assert.equal(missingDetach.ok, false);
  assert.ok(missingDetach.errors.some((e) => e.includes('! Cache-Control')));

  // `!Cache-Control` 缺空格会触发 Cloudflare Pages 400 (100324)
  const missingSpace = validateHeadersContent(`/*
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  !Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`);
  assert.equal(missingSpace.ok, false);
  assert.ok(missingSpace.errors.some((e) => e.includes('100324')));
});

test('computeEpisodeMediaVersions produces 8-char hashes even in --skip-copy fallback mode', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-skipcopy-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'audio.mp3'), Buffer.from('audio-bytes'));
    fs.writeFileSync(path.join(tmpDir, 'transcript.json'), '{"chapters":[]}');
    fs.writeFileSync(path.join(tmpDir, 'cover.webp'), Buffer.from('webp-bytes'));
    fs.writeFileSync(path.join(tmpDir, 'cover-hd.webp'), Buffer.from('hd-webp-bytes'));
    fs.writeFileSync(path.join(tmpDir, 'theme-song.mp3'), Buffer.from('song-bytes'));

    const versions = computeEpisodeMediaVersions(
      { files: { audio: 'audio.mp3', transcript: 'transcript.json', cover: 'cover.jpg', themeSong: 'theme-song.mp3' } },
      tmpDir
    );
    for (const key of ['audio', 'transcript', 'cover', 'coverHd', 'themeSong']) {
      assert.match(versions[key], /^[0-9a-f]{8}$/, `${key} 应返回 8 位哈希`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('runDeployPreflight passes clean dist and blocks cache/font/404/project regressions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-preflight-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const publicDir = path.join(tmpDir, 'public');
    fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'fonts'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'media', 'ep-01'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(publicDir, 'fonts'), { recursive: true });

    const realHeadersPath = path.resolve(import.meta.dirname, '../../web/public/_headers');
    fs.copyFileSync(realHeadersPath, path.join(distDir, '_headers'));
    for (const sub of ['assets', 'fonts', 'media']) {
      fs.writeFileSync(path.join(distDir, sub, '404.html'), '404\n', 'utf8');
    }

    const audioBuf = Buffer.from('audio');
    const trBuf = Buffer.from('{"chapters":[]}');
    const coverBuf = Buffer.from('webp');
    const h = (b) => createHash('sha256').update(b).digest('hex').slice(0, 8);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'audio.mp3'), audioBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'transcript.json'), trBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'cover.webp'), coverBuf);

    const catalog = {
      site: { title: 'Being 的世界', cfProject: 'being-podcast' },
      columns: [],
      episodes: [
        {
          slug: 'ep-01',
          episodeNumber: 1,
          title: '测试篇',
          audioUrl: `/media/ep-01/audio.mp3?v=${h(audioBuf)}`,
          coverUrl: `/media/ep-01/cover.webp?v=${h(coverBuf)}`,
          transcriptUrl: `/media/ep-01/transcript.json?v=${h(trBuf)}`,
        },
      ],
    };
    const catalogStr = JSON.stringify(catalog);
    fs.writeFileSync(path.join(distDir, 'data', 'catalog.json'), catalogStr, 'utf8');
    const catHash = h(Buffer.from(catalogStr, 'utf8'));

    const baseHtml = `<!doctype html><head><title>Being 的世界</title><link rel="canonical" href="https://podcast.being.net.ai/"><meta name="description" content="d"><meta property="og:type" content="website"><meta property="og:url" content="https://podcast.being.net.ai/"><meta property="og:title" content="Being 的世界"><meta property="og:description" content="d"><meta property="og:image" content="https://podcast.being.net.ai/og-cover.png?v=2"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i"><link rel="preload" href="/data/catalog.json?v=${catHash}" as="fetch" crossorigin="anonymous"><link rel="preload" href="/media/ep-01/cover.webp?v=${h(coverBuf)}" as="image"><style data-self-hosted-fonts="full"></style></head><body></body>`;
    fs.writeFileSync(path.join(distDir, 'index.html'), baseHtml, 'utf8');
    fs.writeFileSync(path.join(distDir, 'og-cover.png'), Buffer.from('png'));
    fs.mkdirSync(path.join(distDir, 'episode'), { recursive: true });
    fs.writeFileSync(
      path.join(distDir, 'episode', 'ep-01.html'),
      renderEpisodeStaticHtml(baseHtml, { episode: catalog.episodes[0], site: catalog.site }),
      'utf8'
    );
    fs.writeFileSync(path.join(distDir, 'assets', 'index-abc12345.js'), `const v="${catHash}";`, 'utf8');
    fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc.11111111.woff2'), Buffer.from('woff2'));
    fs.writeFileSync(
      path.join(publicDir, 'fonts', 'manifest.json'),
      JSON.stringify({
        stale: false,
        editorial: { url: '/fonts/noto-serif-sc.11111111.woff2', charCount: 100, charsHash: '11111111' },
        editorialLatin: [],
        mono: [],
      }),
      'utf8'
    );

    const cleanRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-podcast' },
      checkFontCoverage: false,
    });
    assert.equal(cleanRes.ok, true, `干净产物不应失败：${cleanRes.errors.join('; ')}`);

    // 注入 4 项典型回归并确认门禁全部精准拦截
    fs.writeFileSync(path.join(distDir, '404.html'), 'bad root 404', 'utf8');
    fs.writeFileSync(path.join(distDir, 'fonts', 'manifest.json'), '{}', 'utf8');
    fs.writeFileSync(
      path.join(publicDir, 'fonts', 'manifest.json'),
      JSON.stringify({ stale: true, editorial: { url: '/fonts/noto-serif-sc.11111111.woff2' }, mono: [] }),
      'utf8'
    );
    const badRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-site' },
      checkFontCoverage: false,
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.some((e) => e.includes('being-site')));
    assert.ok(badRes.errors.some((e) => e.includes('根目录不得存在 404.html')));
    assert.ok(badRes.errors.some((e) => e.includes('manifest.json 不应发布')));
    assert.ok(badRes.errors.some((e) => e.includes('字体子集已标记过期')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('stripSourceComments, buildUnicodeRangeCss, and collectCoreSiteCharacters isolate core glyphs cleanly', () => {
  const sampleTs = `
    // 伦勃朗斜窗注释不应进入字体
    const url = "https://podcast.being.net.ai/test"; /* 猪鬃干刷块注释 */
    export const label = '暗房入口';
  `;
  const stripped = stripSourceComments(sampleTs);
  assert.ok(stripped.includes('https://podcast.being.net.ai/test'));
  assert.ok(stripped.includes('暗房入口'));
  assert.ok(!stripped.includes('伦勃朗'));
  assert.ok(!stripped.includes('猪鬃'));

  assert.equal(buildUnicodeRangeCss('ABCZ'), 'U+0041-0043, U+005A');

  const core = collectCoreSiteCharacters({
    catalog: {
      site: { title: 'Being 的世界' },
      columns: [],
      episodes: [
        {
          title: '站在岸边',
          summary: '仅在单篇页显示的导语稀缺字：饕餮',
          themeSong: {
            title: '未来小孩',
            lyrics: '[Verse 1]\n独行主歌字：貔貅\n[Chorus]\n站在岸边看浪花',
          },
        },
      ],
    },
    webSrcDir: path.join(os.tmpdir(), 'nonexistent-web-src'),
  });
  assert.ok(core.includes('站') && core.includes('浪') && core.includes('孩'));
  assert.ok(!core.includes('饕') && !core.includes('貔'));
});

test('runDeployPreflight blocks high-bitrate audio, oversized mobile cover, and preloaded extra font', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-mobile-gates-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const publicDir = path.join(tmpDir, 'public');
    fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'fonts'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'media', 'ep-01'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(publicDir, 'fonts'), { recursive: true });

    const realHeadersPath = path.resolve(import.meta.dirname, '../../web/public/_headers');
    fs.copyFileSync(realHeadersPath, path.join(distDir, '_headers'));
    for (const sub of ['assets', 'fonts', 'media']) {
      fs.writeFileSync(path.join(distDir, sub, '404.html'), '404\n', 'utf8');
    }

    // 20 KB for 1 second -> 160 kbps narration (exceeds 96 kbps gate)
    const heavyAudio = Buffer.alloc(20 * 1024, 1);
    const heavyCoverSm = Buffer.alloc(120 * 1024, 2);
    const trBuf = Buffer.from('{"chapters":[]}');
    const h = (b) => createHash('sha256').update(b).digest('hex').slice(0, 8);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'audio.m4a'), heavyAudio);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'cover-sm.webp'), heavyCoverSm);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'cover.webp'), Buffer.from('webp'));
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'transcript.json'), trBuf);

    const catalog = {
      site: { title: 'Being 的世界', cfProject: 'being-podcast', siteUrl: 'https://podcast.being.net.ai', description: 'd', author: 'Being' },
      columns: [],
      episodes: [
        {
          slug: 'ep-01',
          episodeNumber: 1,
          title: '测试篇',
          durationSec: 1,
          audioUrl: `/media/ep-01/audio.m4a?v=${h(heavyAudio)}`,
          coverSmUrl: `/media/ep-01/cover-sm.webp?v=${h(heavyCoverSm)}`,
          coverUrl: `/media/ep-01/cover.webp?v=${h(Buffer.from('webp'))}`,
          transcriptUrl: `/media/ep-01/transcript.json?v=${h(trBuf)}`,
        },
      ],
    };
    const rssMp4 = buildRssXml({
      site: catalog.site,
      episodes: [{ ...catalog.episodes[0], audioUrl: `/media/ep-01/audio.mp4?v=${h(heavyAudio)}` }],
    });
    assert.ok(rssMp4.includes('type="audio/mp4"'));

    const catalogStr = JSON.stringify(catalog);
    fs.writeFileSync(path.join(distDir, 'data', 'catalog.json'), catalogStr, 'utf8');
    const catHash = h(Buffer.from(catalogStr, 'utf8'));

    fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc-core.11111111.woff2'), Buffer.alloc(130 * 1024));
    fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc-extra.22222222.woff2'), Buffer.alloc(10 * 1024));
    fs.writeFileSync(
      path.join(distDir, 'index.html'),
      `<!doctype html><head><link rel="preload" href="/data/catalog.json?v=${catHash}" as="fetch"><link rel="preload" href="/fonts/noto-serif-sc-extra.22222222.woff2" as="font"><style data-self-hosted-fonts="full"></style></head>`,
      'utf8'
    );
    fs.writeFileSync(path.join(distDir, 'assets', 'index-abc12345.js'), `const v="${catHash}";`, 'utf8');
    fs.writeFileSync(
      path.join(publicDir, 'fonts', 'manifest.json'),
      JSON.stringify({
        stale: false,
        editorial: { url: '/fonts/noto-serif-sc-core.11111111.woff2', charCount: 400, charsHash: '11111111' },
        editorialExtra: { url: '/fonts/noto-serif-sc-extra.22222222.woff2', charCount: 800, charsHash: '22222222' },
        editorialLatin: [],
        mono: [],
      }),
      'utf8'
    );

    const badRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-podcast' },
      checkFontCoverage: false,
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.some((e) => e.includes('使用了 .m4a 后缀')));
    assert.ok(badRes.errors.some((e) => e.includes('朗读音频码率超标')));
    assert.ok(badRes.errors.some((e) => e.includes('移动端小封面超过 110 KB')));
    assert.ok(badRes.errors.some((e) => e.includes('首屏核心中文字体超过 120 KB')));
    assert.ok(badRes.errors.some((e) => e.includes('不得预加载按需正文扩展字体包')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('add-spoken-echo helpers locate text, snap silence valleys without clipping tails, and duck/mix cleanly', () => {
  // 1. parseInsertList accepts comma-separated seconds and rejects invalid values
  assert.deepEqual(parseInsertList('208.2, 213.6'), [208.2, 213.6]);
  assert.throws(() => parseInsertList('-1'), /无效的 --insert/);
  assert.throws(() => parseInsertList('abc'), /无效的 --insert/);

  // 2. locateTextRangeInScene ignores punctuation variance and rejects missing phrases
  const words = [
    { word: '只是', start: 31.85, end: 32.15 },
    { word: '此刻，', start: 32.15, end: 32.6 },
    { word: '我', start: 32.9, end: 33.1 },
    { word: '确实', start: 33.1, end: 33.45 },
    { word: '站在', start: 33.45, end: 33.75 },
    { word: '这里。', start: 33.75, end: 34.0 },
  ];
  const loc = locateTextRangeInScene(words, '只是此刻我确实站在这里');
  assert.equal(loc.srcStart, 31.85);
  assert.equal(loc.srcEnd, 34.0);
  assert.throws(() => locateTextRangeInScene(words, '不存在的句子'), /未在场景词级时间轴中找到/);

  // 3. snapSpeechBoundaries expands a premature Whisper end-timestamp across trailing syllable into silence
  const sr = 1000;
  const samples = new Float32Array(4000); // 4.0s
  // Active speech sits in [1.00s, 2.30s]; Whisper stopped early at 2.05s
  for (let i = 1000; i < 2300; i += 1) {
    samples[i] = 0.25 * Math.sin((2 * Math.PI * 180 * i) / sr);
  }
  const snapped = snapSpeechBoundaries(samples, sr, 1.05, 2.05);
  assert.ok(snapped.srcStart <= 1.0, `起点应吸附至语音前静音谷，实际 ${snapped.srcStart}`);
  assert.ok(snapped.srcEnd >= 2.3, `终点应扩展包含 2.05--2.30s 尾音，实际 ${snapped.srcEnd}`);

  // 4. smooth duck envelope + mixDuckedSongWithEcho enforces -1 dB ceiling & stereo PCM WAV roundtrip
  const env = buildSmoothDuckEnvelope(4000, sr, 1500, 1000, -3.0, 0.2);
  assert.equal(env[0], 1);
  assert.equal(env[3999], 1);
  assert.ok(Math.abs(env[2000] - 10 ** (-3 / 20)) < 1e-4);
  assert.ok(env[1400] < 1 && env[1400] > env[2000]);

  const songL = new Float32Array(4000).fill(0.2);
  const songR = new Float32Array(4000).fill(0.2);
  const speech = new Float32Array(600).fill(0.3);
  const ir = makeWarmRoomIrStereo(sr, 0.3);
  assert.equal(ir.left.length, ir.right.length);

  const mixed = mixDuckedSongWithEcho({
    songLeft: songL,
    songRight: songR,
    drySpeech: speech,
    wetLeft: new Float32Array(800).fill(0.05),
    wetRight: new Float32Array(800).fill(0.05),
    sampleRate: sr,
    insertSec: 1.5,
    dbAboveBg: 2.0,
    duckDb: -2.5,
    reverbWet: 0.15,
    fadeDuckSec: 0.2,
    ceilingDb: -1.0,
  });
  const maxPeak = Math.max(...mixed.left.map(Math.abs), ...mixed.right.map(Math.abs));
  assert.ok(maxPeak <= 10 ** (-1 / 20) + 1e-4);
  assert.throws(
    () =>
      mixDuckedSongWithEcho({
        songLeft: songL,
        songRight: songR,
        drySpeech: speech,
        sampleRate: sr,
        insertSec: 5.0,
      }),
    /超出歌曲时长/
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-spoken-echo-test-'));
  try {
    const wavPath = path.join(tmpDir, 'stereo.wav');
    writePcm16Wav(wavPath, [mixed.left, mixed.right], sr);
    const decoded = readPcm16Wav(wavPath);
    assert.equal(decoded.sampleRate, sr);
    assert.equal(decoded.numChannels, 2);
    assert.equal(decoded.frameCount, 4000);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('readPcm16MonoWav decodes mono, skips extra RIFF chunks, downmixes stereo, and rejects invalid headers', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-wav-utils-test-'));
  try {
    const sr = 24000;
    const monoSrc = new Float32Array(240);
    for (let i = 0; i < monoSrc.length; i += 1) {
      monoSrc[i] = 0.5 * Math.sin((2 * Math.PI * 300 * i) / sr);
    }
    const monoPath = path.join(tmpDir, 'nested', 'mono.wav');
    writePcmWav(monoPath, monoSrc, sr);
    const monoDecoded = readPcm16MonoWav(monoPath);
    assert.equal(monoDecoded.sampleRate, sr);
    assert.equal(monoDecoded.numChannels, 1);
    assert.equal(monoDecoded.samples.length, monoSrc.length);
    for (let i = 0; i < monoSrc.length; i += 1) {
      assert.ok(Math.abs(monoDecoded.samples[i] - monoSrc[i]) < 1e-3);
    }

    // Build a stereo WAV containing an extra JUNK chunk before data
    const frames = 80;
    const junkPayload = Buffer.from('PADDING!');
    const dataSize = frames * 4;
    const buf = Buffer.alloc(12 + 24 + (8 + junkPayload.length) + (8 + dataSize));
    let off = 0;
    buf.write('RIFF', off); off += 4;
    buf.writeUInt32LE(buf.length - 8, off); off += 4;
    buf.write('WAVE', off); off += 4;
    buf.write('fmt ', off); off += 4;
    buf.writeUInt32LE(16, off); off += 4;
    buf.writeUInt16LE(1, off); off += 2;
    buf.writeUInt16LE(2, off); off += 2;
    buf.writeUInt32LE(sr, off); off += 4;
    buf.writeUInt32LE(sr * 4, off); off += 4;
    buf.writeUInt16LE(4, off); off += 2;
    buf.writeUInt16LE(16, off); off += 2;
    buf.write('JUNK', off); off += 4;
    buf.writeUInt32LE(junkPayload.length, off); off += 4;
    junkPayload.copy(buf, off); off += junkPayload.length;
    buf.write('data', off); off += 4;
    buf.writeUInt32LE(dataSize, off); off += 4;
    for (let i = 0; i < frames; i += 1) {
      buf.writeInt16LE(16384, off); // L = +0.5
      buf.writeInt16LE(8192, off + 2); // R = +0.25 -> mono avg = 0.375
      off += 4;
    }
    const stereoPath = path.join(tmpDir, 'stereo-junk.wav');
    fs.writeFileSync(stereoPath, buf);
    const stereoDecoded = readPcm16MonoWav(stereoPath);
    assert.equal(stereoDecoded.numChannels, 2);
    assert.equal(stereoDecoded.samples.length, frames);
    assert.ok(Math.abs(stereoDecoded.samples[0] - 0.375) < 1e-4);

    const badPath = path.join(tmpDir, 'bad.wav');
    fs.writeFileSync(badPath, Buffer.from('NOT_A_WAV_FILE_PAYLOAD_00000000000000000000000000'));
    assert.throws(() => readPcm16MonoWav(badPath), /非标准 RIFF\/WAVE/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('voice-master aligns sub-parts, tames plosive-depressed sentences, preserves length/gaps, and stays non-destructive', () => {
  const sr = 24000;
  const makeVoiceTone = (durSec, amp) => {
    const n = Math.floor(sr * durSec);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const t = i / sr;
      // Speech-like harmonic stack (chest 160 Hz + formant 680 Hz + presence 1800 Hz)
      out[i] =
        amp *
        (0.55 * Math.sin(2 * Math.PI * 160 * t) +
          0.35 * Math.sin(2 * Math.PI * 680 * t) +
          0.2 * Math.sin(2 * Math.PI * 1800 * t));
    }
    return out;
  };

  // 1. Sub-part splice alignment: p0 is 7 dB quieter than p1, separated by 40 ms digital zeros
  const p0 = makeVoiceTone(1.6, 0.06);
  const spliceZero = new Float32Array(Math.floor(sr * 0.04));
  const p1 = makeVoiceTone(1.6, 0.14);
  const spliced = new Float32Array(p0.length + spliceZero.length + p1.length);
  spliced.set(p0, 0);
  spliced.set(spliceZero, p0.length);
  spliced.set(p1, p0.length + spliceZero.length);

  const detectedSpans = findSubPartSpans(spliced, sr);
  assert.equal(detectedSpans.length, 2);

  const beforeDelta = Math.abs(
    measureRelativeGatedLufs(spliced.subarray(detectedSpans[0][0], detectedSpans[0][1]), sr) -
      measureRelativeGatedLufs(spliced.subarray(detectedSpans[1][0], detectedSpans[1][1]), sr)
  );
  assert.ok(beforeDelta > 6.5, `原始子段差应 >6.5 dB，实际 ${beforeDelta.toFixed(2)}`);

  const masteredSpliced = masterSentenceSamples(spliced, sr, DEFAULT_VOICE_MASTER_OPTIONS);
  assert.equal(masteredSpliced.length, spliced.length);
  const afterDelta = Math.abs(
    measureRelativeGatedLufs(masteredSpliced.subarray(detectedSpans[0][0], detectedSpans[0][1]), sr) -
      measureRelativeGatedLufs(masteredSpliced.subarray(detectedSpans[1][0], detectedSpans[1][1]), sr)
  );
  assert.ok(afterDelta < 1.8, `对齐后子段差应 <1.8 dB，实际 ${afterDelta.toFixed(2)}`);

  // 1b. Intra-subpart natural silence-valley clause leveling (non-zero low-energy breath pause >= 55 ms)
  const c0 = makeVoiceTone(1.2, 0.22);
  const breathGap = makeVoiceTone(0.09, 0.003); // Non-zero -50 dB breath valley (not digital zero splice)
  const c1 = makeVoiceTone(1.2, 0.09);
  const twoClause = new Float32Array(c0.length + breathGap.length + c1.length);
  twoClause.set(c0, 0);
  twoClause.set(breathGap, c0.length);
  twoClause.set(c1, c0.length + breathGap.length);
  assert.equal(findSubPartSpans(twoClause, sr).length, 1); // Confirmed single sub-part
  const clauseBeforeDiff = Math.abs(
    measureRelativeGatedLufs(twoClause.subarray(0, c0.length), sr) -
      measureRelativeGatedLufs(twoClause.subarray(c0.length + breathGap.length), sr)
  );
  assert.ok(clauseBeforeDiff > 7.0);
  const masteredTwoClause = masterSentenceSamples(twoClause, sr, DEFAULT_VOICE_MASTER_OPTIONS);
  const clauseAfterDiff = Math.abs(
    measureRelativeGatedLufs(masteredTwoClause.subarray(0, c0.length), sr) -
      measureRelativeGatedLufs(masteredTwoClause.subarray(c0.length + breathGap.length), sr)
  );
  assert.ok(clauseAfterDiff < 2.2, `意群均衡后落差应 <2.2 dB，实际 ${clauseAfterDiff.toFixed(2)}`);

  // 2. Scene mastering: sentence 0 is hot, sentence 1 is depressed by a single plosive spike, sentence 2 is pure silence
  const padHead = new Float32Array(Math.floor(sr * 0.2));
  const sent0 = makeVoiceTone(1.5, 0.28);
  const gap01 = new Float32Array(Math.floor(sr * 0.25));
  gap01[Math.floor(gap01.length / 2)] = 0.002; // Sentinel sample to verify inter-sentence gap preservation
  const sent1 = makeVoiceTone(1.8, 0.08);
  for (let i = 0; i < 48; i += 1) {
    sent1[Math.floor(sr * 0.8) + i] = 0.95 * Math.sin((Math.PI * i) / 48); // Single 2 ms plosive spike
  }
  const gap12 = new Float32Array(Math.floor(sr * 0.2));
  const sent2Silent = new Float32Array(Math.floor(sr * 0.8)); // Pure silence sentence

  const totalLen = padHead.length + sent0.length + gap01.length + sent1.length + gap12.length + sent2Silent.length;
  const sceneBuf = new Float32Array(totalLen);
  let pos = 0;
  sceneBuf.set(padHead, pos); pos += padHead.length;
  const s0Start = pos / sr;
  sceneBuf.set(sent0, pos); pos += sent0.length;
  const s0End = pos / sr;
  const gapSentinelIdx = pos + Math.floor(gap01.length / 2);
  sceneBuf.set(gap01, pos); pos += gap01.length;
  const s1Start = pos / sr;
  sceneBuf.set(sent1, pos); pos += sent1.length;
  const s1End = pos / sr;
  sceneBuf.set(gap12, pos); pos += gap12.length;
  const s2Start = pos / sr;
  sceneBuf.set(sent2Silent, pos); pos += sent2Silent.length;
  const s2End = pos / sr;

  const meta = [
    { text: '热句测试。', start: s0Start, end: s0End },
    { text: '尖峰压低句测试。', start: s1Start, end: s1End },
    { text: '静音句。', start: s2Start, end: s2End },
    { text: '越界坏区。', start: 999, end: 1005 },
    { text: '反转坏区。', start: 2.0, end: 1.0 },
  ];

  const { samples: outScene, stats } = masterSceneSamples(sceneBuf, sr, meta, DEFAULT_VOICE_MASTER_OPTIONS);
  assert.equal(outScene.length, sceneBuf.length);
  assert.equal(stats.processedCount, 2); // Only the 2 audible sentences counted
  assert.ok(Math.abs(stats.afterMaxLufs - stats.afterMinLufs) < 0.6, `句间跨度应 <0.6 dB，实际 ${(stats.afterMaxLufs - stats.afterMinLufs).toFixed(2)}`);
  assert.ok(Math.abs(stats.afterMinLufs - DEFAULT_VOICE_MASTER_OPTIONS.targetLufs) < 0.5);
  assert.ok(stats.peakDbfs <= -0.95, `输出峰值应不超过 -1.0 dBFS，实际 ${stats.peakDbfs.toFixed(2)}`);
  assert.equal(outScene[gapSentinelIdx], sceneBuf[gapSentinelIdx]); // Inter-sentence audio untouched

  let silentMax = 0;
  for (let i = Math.round(s2Start * sr); i < Math.round(s2End * sr); i += 1) {
    assert.ok(Number.isFinite(outScene[i]));
    if (Math.abs(outScene[i]) > silentMax) silentMax = Math.abs(outScene[i]);
  }
  assert.equal(silentMax, 0); // Pure silence never boosted

  // 3. Non-destructive WAV file wrapper keeps source bytes 100% untouched
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-voice-master-test-'));
  try {
    const srcPath = path.join(tmpDir, 'S01.wav');
    const dstPath = path.join(tmpDir, 'out', 'S01.wav');
    writePcmWav(srcPath, sceneBuf, sr);
    const hashBefore = createHash('sha256').update(fs.readFileSync(srcPath)).digest('hex');

    const res = masterSceneWavFile(srcPath, dstPath, meta, DEFAULT_VOICE_MASTER_OPTIONS);
    const hashAfter = createHash('sha256').update(fs.readFileSync(srcPath)).digest('hex');
    assert.equal(hashAfter, hashBefore);
    assert.equal(res.sampleCount, sceneBuf.length);
    assert.equal(readWavDurationSec(dstPath), readWavDurationSec(srcPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('resolveVoiceMasterOptions applies CLI > episode.json mixOptions > broadcast defaults and validates bounds', () => {
  const def = resolveVoiceMasterOptions({}, null);
  assert.deepEqual(def, { enabled: true, targetLufs: -15.6, ceilingDbfs: -1.0 });

  const fromEp = resolveVoiceMasterOptions(
    {},
    { voiceMaster: false, voiceTargetLufs: -17.0, voiceCeilingDbfs: -1.5 }
  );
  assert.deepEqual(fromEp, { enabled: false, targetLufs: -17.0, ceilingDbfs: -1.5 });

  // Symmetric CLI override via --voice-master + --voice-lufs beats episode.json voiceMaster: false
  const cliReenable = parseMixArgs(['--slug', 'ep-test', '--voice-master', '--voice-lufs', '-15.0']);
  assert.deepEqual(
    resolveVoiceMasterOptions(cliReenable, { voiceMaster: false, voiceTargetLufs: -17.0 }),
    { enabled: true, targetLufs: -15.0, ceilingDbfs: -1.0 }
  );

  const cliDisable = parseMixArgs(['--slug', 'ep-test', '--no-voice-master']);
  assert.equal(resolveVoiceMasterOptions(cliDisable, { voiceMaster: true }).enabled, false);

  // Invalid CLI --voice-lufs fails fast instead of silently falling back
  assert.throws(() => parseMixArgs(['--slug', 'ep-test', '--voice-lufs', 'abc']), /无效的 --voice-lufs/);
  assert.throws(() => parseMixArgs(['--slug', 'ep-test', '--voice-lufs', '--dry-run']), /无效的 --voice-lufs/);
  assert.throws(() => parseMixArgs(['--slug', 'ep-test', '--voice-lufs']), /无效的 --voice-lufs/);

  // Out-of-range loudness / ceiling values fail fast
  assert.throws(
    () => resolveVoiceMasterOptions({ voiceLufs: -5.0, voiceLufsSet: true }, null),
    /超出安全范围/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({ voiceLufs: -40.0, voiceLufsSet: true }, null),
    /超出安全范围/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({}, { voiceCeilingDbfs: 0.5 }),
    /超出安全范围/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({}, { voiceCeilingDbfs: -15.0 }),
    /超出安全范围/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({}, { voiceTargetLufs: -8.5, voiceCeilingDbfs: -9.0 }),
    /须低于限幅峰值/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({ voiceLufs: -9.0, voiceLufsSet: true }, { voiceCeilingDbfs: -9.5 }),
    /须低于限幅峰值/
  );
  // Invalid non-numeric episode.json mixOptions fail fast
  assert.throws(
    () => resolveVoiceMasterOptions({}, { voiceTargetLufs: 'bad' }),
    /voiceTargetLufs 必须为有限数值/
  );
  assert.throws(
    () => resolveVoiceMasterOptions({}, { voiceCeilingDbfs: Number.NaN }),
    /voiceCeilingDbfs 必须为有限数值/
  );
  // Real CLI subprocess rejects invalid --voice-lufs with exit code 2
  const mixScriptPath = path.resolve(import.meta.dirname, '../mix-episode.mjs');
  const cliBad = spawnSync(
    process.execPath,
    [mixScriptPath, '--slug', 'ep-nonexistent', '--voice-lufs', 'not-a-num'],
    { encoding: 'utf8' }
  );
  assert.equal(cliBad.status, 2);
  assert.match(cliBad.stderr || '', /无效的 --voice-lufs/);
});

test('readPcm16MonoWav handles odd-sized RIFF chunks, data-before-fmt ordering, and rejects non-16-bit PCM', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-wav-edge-test-'));
  try {
    const sr = 24000;
    const frames = 16;
    const dataSize = frames * 2;

    // 1. Odd-sized 7-byte JUNK chunk (requires 1 pad byte) + data chunk BEFORE fmt chunk
    const oddJunk = Buffer.from('ODD7BYT'); // length 7 -> padded to 8
    const oddBuf = Buffer.alloc(12 + (8 + oddJunk.length + 1) + (8 + dataSize) + 24);
    let off = 0;
    oddBuf.write('RIFF', off); off += 4;
    oddBuf.writeUInt32LE(oddBuf.length - 8, off); off += 4;
    oddBuf.write('WAVE', off); off += 4;
    oddBuf.write('JUNK', off); off += 4;
    oddBuf.writeUInt32LE(oddJunk.length, off); off += 4;
    oddJunk.copy(oddBuf, off); off += oddJunk.length + 1; // word-alignment pad byte
    oddBuf.write('data', off); off += 4;
    oddBuf.writeUInt32LE(dataSize, off); off += 4;
    for (let i = 0; i < frames; i += 1) {
      oddBuf.writeInt16LE(16384, off); // +0.5
      off += 2;
    }
    oddBuf.write('fmt ', off); off += 4;
    oddBuf.writeUInt32LE(16, off); off += 4;
    oddBuf.writeUInt16LE(1, off); off += 2;
    oddBuf.writeUInt16LE(1, off); off += 2;
    oddBuf.writeUInt32LE(sr, off); off += 4;
    oddBuf.writeUInt32LE(sr * 2, off); off += 4;
    oddBuf.writeUInt16LE(2, off); off += 2;
    oddBuf.writeUInt16LE(16, off); off += 2;

    const oddPath = path.join(tmpDir, 'odd-data-before-fmt.wav');
    fs.writeFileSync(oddPath, oddBuf);
    const decoded = readPcm16MonoWav(oddPath);
    assert.equal(decoded.sampleRate, sr);
    assert.equal(decoded.numChannels, 1);
    assert.equal(decoded.samples.length, frames);
    assert.ok(Math.abs(decoded.samples[0] - 0.5) < 1e-4);

    // 2. Reject 24-bit PCM and 32-bit IEEE float (format=3)
    const makeFmtWav = (format, bits) => {
      const b = Buffer.alloc(44 + 8);
      b.write('RIFF', 0); b.writeUInt32LE(44, 4); b.write('WAVE', 8);
      b.write('fmt ', 12); b.writeUInt32LE(16, 16);
      b.writeUInt16LE(format, 20); b.writeUInt16LE(1, 22);
      b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * (bits / 8), 28);
      b.writeUInt16LE(bits / 8, 32); b.writeUInt16LE(bits, 34);
      b.write('data', 36); b.writeUInt32LE(8, 40);
      return b;
    };
    const pcm24Path = path.join(tmpDir, 'pcm24.wav');
    const float32Path = path.join(tmpDir, 'float32.wav');
    fs.writeFileSync(pcm24Path, makeFmtWav(1, 24));
    fs.writeFileSync(float32Path, makeFmtWav(3, 32));
    assert.throws(() => readPcm16MonoWav(pcm24Path), /仅支持 16-bit PCM WAV/);
    assert.throws(() => readPcm16MonoWav(float32Path), /仅支持 16-bit PCM WAV/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('lookaheadLimit ramps smoothly without step clicks, gates low room-tone, caps boost, and handles overlaps & multi-SR', () => {
  const sr = 24000;
  const ceiling = Math.pow(10, -1.0 / 20);

  // 1. Sharp single-sample transient + peak at sample 0: zero clipping AND smooth gain ramp (no 1-sample step)
  const sharp = new Float64Array(sr * 0.5);
  for (let i = 0; i < sharp.length; i += 1) {
    sharp[i] = 0.3 * Math.sin((2 * Math.PI * 300 * i) / sr);
  }
  sharp[0] = 2.0;
  sharp[6000] = 3.0;
  const limited = lookaheadLimit(sharp, sr, ceiling, 5, 65);
  let maxOut = 0;
  for (let i = 0; i < limited.length; i += 1) {
    assert.ok(Number.isFinite(limited[i]));
    if (Math.abs(limited[i]) > maxOut) maxOut = Math.abs(limited[i]);
  }
  assert.ok(maxOut <= ceiling + 1e-9, `峰值超出上限：${maxOut}`);

  // Verify smooth sample-to-sample pre-attack gain progression over [6000 - la .. 6000]
  const la = Math.floor((sr * 5) / 1000);
  let prevGain = null;
  let maxGainStepDb = 0;
  for (let i = 6000 - la - 5; i <= 6000; i += 1) {
    if (Math.abs(sharp[i]) < 0.05) {
      prevGain = null; // Reset across sine zero-crossings so we only measure true adjacent sample pairs
      continue;
    }
    const g = Math.abs(limited[i] / sharp[i]);
    if (prevGain !== null) {
      const stepDb = Math.abs(20 * Math.log10(Math.max(1e-9, prevGain) / Math.max(1e-9, g)));
      if (stepDb > maxGainStepDb) maxGainStepDb = stepDb;
    }
    prevGain = g;
  }
  assert.ok(maxGainStepDb < 0.25, `前瞻攻击增益发生突变阶跃：${maxGainStepDb.toFixed(2)} dB`);

  // 2. Non-zero -65 dBFS room-tone noise floor must stay untouched & excluded from processedCount
  const noise = new Float32Array(sr);
  let seed = 1337;
  for (let i = 0; i < noise.length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noise[i] = ((seed / 4294967296) * 2 - 1) * 0.0009; // RMS ~ 0.0005 (-66 dBFS < MIN_AUDIBLE_RMS)
  }
  const noiseBeforeRms = Math.sqrt(noise.reduce((s, v) => s + v * v, 0) / noise.length);
  assert.ok(noiseBeforeRms > 1e-4 && noiseBeforeRms < MIN_AUDIBLE_RMS);
  const noiseOut = masterSentenceSamples(noise, sr);
  const noiseAfterRms = Math.sqrt(noiseOut.reduce((s, v) => s + v * v, 0) / noiseOut.length);
  assert.ok(Math.abs(20 * Math.log10(noiseAfterRms / noiseBeforeRms)) < 0.1, '环境底噪不应被放大');

  const { stats: noiseStats } = masterSceneSamples(noise, sr, [{ start: 0, end: 1.0 }]);
  assert.equal(noiseStats.processedCount, 0);

  // 3. Very quiet audible clip (-45 dBFS) must respect MAX_TOTAL_BOOST_DB global cap
  const quiet = new Float32Array(sr * 1.2);
  for (let i = 0; i < quiet.length; i += 1) {
    quiet[i] = 0.007 * Math.sin((2 * Math.PI * 320 * i) / sr); // RMS ~ 0.00495 >= MIN_AUDIBLE_RMS
  }
  const quietBeforeLufs = measureRelativeGatedLufs(quiet, sr);
  const quietOut = masterSentenceSamples(quiet, sr);
  const quietAfterLufs = measureRelativeGatedLufs(quietOut, sr);
  assert.ok(
    quietAfterLufs - quietBeforeLufs <= MAX_TOTAL_BOOST_DB + 0.6,
    `超弱句总增益超出安全上限：+${(quietAfterLufs - quietBeforeLufs).toFixed(2)} dB`
  );

  // 4. Multi-sample-rate convergence + custom targetLufs / ceilingDbfs / highpassHz=0
  for (const testSr of [16000, 44100, 48000]) {
    const tone = new Float32Array(Math.floor(testSr * 1.4));
    for (let i = 0; i < tone.length; i += 1) {
      tone[i] = 0.14 * Math.sin((2 * Math.PI * 440 * i) / testSr);
    }
    const res = masterSentenceSamples(tone, testSr, {
      targetLufs: -18.0,
      ceilingDbfs: -2.0,
      highpassHz: 0,
    });
    assert.equal(res.length, tone.length);
    assert.ok(Array.from(res).every(Number.isFinite));
    const measured = measureRelativeGatedLufs(res, testSr);
    assert.ok(Math.abs(measured - -18.0) < 0.5, `${testSr} Hz 未收敛至 -18.0 LUFS：${measured.toFixed(2)}`);
    let pk = 0;
    for (let i = 0; i < res.length; i += 1) if (Math.abs(res[i]) > pk) pk = Math.abs(res[i]);
    assert.ok(pk <= Math.pow(10, -2.0 / 20) + 1e-6);
  }

  // 5. Overlapping sentence timestamps do not overwrite the earlier sentence tail and report overlappedCount
  const scene = new Float32Array(sr * 3);
  for (let i = 0; i < scene.length; i += 1) {
    scene[i] = 0.12 * Math.sin((2 * Math.PI * 260 * i) / sr);
  }
  const soloFirst = masterSceneSamples(scene, sr, [{ start: 0.2, end: 1.5 }]).samples;
  const { samples: overlapped, stats: ovStats } = masterSceneSamples(scene, sr, [
    { start: 0.2, end: 1.5 },
    { start: 1.2, end: 2.5 },
  ]);
  assert.equal(ovStats.overlappedCount, 1);
  assert.equal(ovStats.processedCount, 2);
  // First sentence tail [1.2s, 1.5s) remains intact (identical to soloFirst)
  for (let i = Math.round(1.2 * sr); i < Math.round(1.5 * sr); i += 1) {
    assert.equal(overlapped[i], soloFirst[i]);
  }
});

test('voice-master vocalRide lifts weak paragraph openings and tames post-onset intra-clause sag without boosting silence', () => {
  const sr = 24000;

  // Case A: Weak 0.5s opening (-26 dB) followed by strong 1.5s continuation (-14 dB) with no internal pause
  const weakOpen = new Float32Array(sr * 2.0);
  for (let i = 0; i < weakOpen.length; i += 1) {
    const amp = i < sr * 0.5 ? 0.05 : 0.22;
    weakOpen[i] = amp * Math.sin((2 * Math.PI * 260 * i) / sr);
  }
  const weakBeforeDiff =
    measureRelativeGatedLufs(weakOpen.subarray(sr * 0.5), sr) -
    measureRelativeGatedLufs(weakOpen.subarray(0, sr * 0.5), sr);
  const weakOut = masterSentenceSamples(weakOpen, sr);
  const weakAfterDiff =
    measureRelativeGatedLufs(weakOut.subarray(sr * 0.5), sr) -
    measureRelativeGatedLufs(weakOut.subarray(0, sr * 0.5), sr);
  assert.ok(weakBeforeDiff > 11.0, `构造前置差值应 > 11 dB，实际 ${weakBeforeDiff.toFixed(1)}`);
  assert.ok(
    weakAfterDiff < weakBeforeDiff - 5.0,
    `偏弱开头应被明显托起：前 ${weakBeforeDiff.toFixed(1)} dB -> 后 ${weakAfterDiff.toFixed(1)} dB`
  );

  // Case B: Loud 0.4s onset burst (-10 dB) followed by sagging 1.2s continuation (-24 dB), plus silent valley
  const sagClause = new Float32Array(sr * 2.4);
  for (let i = 0; i < sr * 0.4; i += 1) {
    sagClause[i] = 0.35 * Math.sin((2 * Math.PI * 280 * i) / sr);
  }
  for (let i = sr * 0.4; i < sr * 1.6; i += 1) {
    sagClause[i] = 0.065 * Math.sin((2 * Math.PI * 280 * i) / sr);
  }
  // [1.6s, 2.0s) remains exact zero silence; [2.0s, 2.4s) resumes normal speech
  for (let i = sr * 2.0; i < sr * 2.4; i += 1) {
    sagClause[i] = 0.18 * Math.sin((2 * Math.PI * 280 * i) / sr);
  }
  const sagBeforeDiff =
    measureRelativeGatedLufs(sagClause.subarray(0, sr * 0.4), sr) -
    measureRelativeGatedLufs(sagClause.subarray(sr * 0.5, sr * 1.5), sr);
  const sagOut = masterSentenceSamples(sagClause, sr);
  const sagAfterDiff =
    measureRelativeGatedLufs(sagOut.subarray(0, sr * 0.4), sr) -
    measureRelativeGatedLufs(sagOut.subarray(sr * 0.5, sr * 1.5), sr);
  assert.ok(
    sagAfterDiff < sagBeforeDiff - 6.0,
    `句首冲高后塌陷应被平滑拉齐：前 ${sagBeforeDiff.toFixed(1)} dB -> 后 ${sagAfterDiff.toFixed(1)} dB`
  );
  // Pure silence valley remains silent
  let valleyMax = 0;
  for (let i = Math.floor(sr * 1.65); i < Math.floor(sr * 1.95); i += 1) {
    if (Math.abs(sagOut[i]) > valleyMax) valleyMax = Math.abs(sagOut[i]);
  }
  assert.ok(valleyMax < 1e-4, `静音谷不应被抬噪：${valleyMax}`);
});

test('collectCoreSiteCharacters bounds core glyphs to recent episodes and partitionExtraCharacters tiers by frequency', () => {
  // 构造 16 期节目（超出 CORE_RECENT_EPISODES=12），验证核心字集封顶：
  // 仅最新 1 期纳入代表词句，最新 12 期纳入篇名与歌名，更早历史篇字符全部落入按需切片
  const episodes = [];
  const rareTitles = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳';
  const rareChorus = '魑魅魍魉饕餮貔貅麒麟凤凰鸳鸯鲲鹏';
  for (let i = 1; i <= 16; i += 1) {
    episodes.push({
      slug: `ep-${String(i).padStart(2, '0')}`,
      episodeNumber: i,
      publishedAt: `2026-12-${String(i).padStart(2, '0')}`,
      title: `篇${rareTitles[i - 1]}`,
      summary: '摘要',
      themeSong: {
        title: `歌${rareTitles[i - 1]}`,
        signatureLine: `句${rareChorus[i - 1]}`,
      },
    });
  }
  assert.equal(CORE_RECENT_EPISODES, 12);
  const core = collectCoreSiteCharacters({
    catalog: { site: { title: 'Being 的世界' }, columns: [], episodes },
    webSrcDir: path.join(os.tmpdir(), 'nonexistent-web-src'),
  });
  // 最新 1 期（第 16 期）标题与代表句都在核心包
  assert.ok(core.includes(rareTitles[15]));
  assert.ok(core.includes(rareChorus[15]));
  // 第 5 期（最新 12 期内，第 16..5 期）标题在核心包，但代表句不在核心包
  assert.ok(core.includes(rareTitles[4]));
  assert.ok(!core.includes(rareChorus[4]));
  // 第 1--4 期（超出最新 12 期）标题与代表句均不进核心包
  for (let i = 0; i < 4; i += 1) {
    assert.ok(!core.includes(rareTitles[i]));
    assert.ok(!core.includes(rareChorus[i]));
  }

  // 按字频降序切片：高频字聚在前片，低频字落入尾片，且各片严格互斥
  const freq = new Map([
    ['高', 50],
    ['频', 40],
    ['中', 10],
    ['低', 1],
    ['罕', 1],
  ]);
  const chunks = partitionExtraCharacters('罕低中频高', { charFrequencies: freq, chunkSize: 2 });
  assert.equal(chunks.length, 3);
  assert.ok(chunks[0].includes('高') && chunks[0].includes('频'));
  assert.ok(chunks[1].includes('中'));
  assert.equal(chunks.join('').length, 5);
  assert.equal(new Set(chunks.join('')).size, 5);

  // 避免末尾 1 字极小残片：441 字按 220 切片应合并为 2 片（220 + 221），而非切出 1 字孤片
  const chars441 = Array.from({ length: 441 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join('');
  const balanced = partitionExtraCharacters(chars441, { chunkSize: 220 });
  assert.equal(balanced.length, 2);
  assert.equal(balanced[0].length, 220);
  assert.equal(balanced[1].length, 221);

  const css = buildEditorialChunksCss([
    {
      family: 'Noto Serif SC',
      weight: '200 900',
      url: '/fonts/noto-serif-sc-p01.12345678.woff2',
      unicodeRange: 'U+4E00-4E05',
    },
  ]);
  assert.ok(css.includes('unicode-range:U+4E00-4E05;'));
  assert.ok(css.includes('/fonts/noto-serif-sc-p01.12345678.woff2'));
});

test('writeEpisodeLyricsFile externalizes full lyrics/timings and keeps catalog.json lean while preserving full font coverage', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-ext-lyrics-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const destDir = path.join(tmpDir, 'public-media');
    fs.mkdirSync(distDir, { recursive: true });
    fs.mkdirSync(destDir, { recursive: true });

    const recording = Buffer.from('mock-theme-song');
    fs.writeFileSync(path.join(distDir, 'audio.mp3'), Buffer.from('mock-audio'));
    fs.writeFileSync(path.join(distDir, 'transcript.json'), '{"chapters":[]}');
    fs.writeFileSync(path.join(distDir, 'theme-song.mp3'), recording);

    const timelinePath = path.join(tmpDir, 'theme-song-timeline.json');
    fs.writeFileSync(
      timelinePath,
      JSON.stringify({
        audioSha256: createHash('sha256').update(recording).digest('hex'),
        lyrics: '[Verse 1]\n主歌稀缺字：饕餮\n\n[Chorus]\n副歌代表句在这里',
        lyricTimings: [[5, 10], [12, 18]],
      }),
      'utf8'
    );

    const ep = {
      slug: 'ep-lean',
      episodeNumber: 9,
      title: '轻索引测试',
      summary: '一段精炼导语。',
      publishedAt: '2026-12-27',
      durationSec: 120,
      chapterCount: 1,
      themeSong: {
        title: '只要还在场',
        styleTags: 'cinematic atmospheric post-rock, lush strings, 90 BPM, D minor',
        lyrics: '旧静态歌词',
        durationSec: 210,
        sunoUrl: 'https://suno.com/song/demo',
      },
      files: {
        audio: 'audio.mp3',
        transcript: 'transcript.json',
        themeSong: 'theme-song.mp3',
      },
    };

    assert.equal(extractTempoLabel(ep.themeSong.styleTags), '90 BPM');
    assert.equal(extractTempoLabel('warm acoustic rubato ballad'), 'RUBATO');
    assert.equal(extractSignatureLyricLine('[Verse]\n第一行\n[Chorus]\n高潮句'), '高潮句');

    const lyricsOut = writeEpisodeLyricsFile(ep, {
      distDir,
      destDir,
      lyricTimelinePath: timelinePath,
      warn: () => {},
    });
    assert.equal(lyricsOut.lyricsFile, 'lyrics.json');
    assert.match(lyricsOut.lyricsHash, /^[0-9a-f]{8}$/);
    const writtenLyrics = JSON.parse(fs.readFileSync(lyricsOut.lyricsPath, 'utf8'));
    assert.equal(writtenLyrics.slug, 'ep-lean');
    assert.ok(writtenLyrics.lyrics.includes('饕餮'));
    assert.deepEqual(writtenLyrics.lyricTimings, [[5, 10], [12, 18]]);

    const catalogItem = buildCatalogEpisode(ep, {
      distDir,
      lyricTimelinePath: timelinePath,
      lyricsFileOverride: lyricsOut.lyricsFile,
      resolvedThemeSong: lyricsOut.resolved,
      mediaVersions: {
        audio: '11111111',
        transcript: '22222222',
        themeSong: '33333333',
        lyrics: lyricsOut.lyricsHash,
      },
      warn: () => {},
    });
    assert.equal(catalogItem.themeSong.signatureLine, '副歌代表句在这里');
    assert.equal(catalogItem.themeSong.tempoLabel, '90 BPM');
    assert.equal(catalogItem.themeSong.hasLyrics, true);
    assert.equal(catalogItem.themeSong.hasTimedLyrics, true);
    assert.equal(catalogItem.themeSong.lyricsUrl, `/media/ep-lean/lyrics.json?v=${lyricsOut.lyricsHash}`);
    assert.equal('lyrics' in catalogItem.themeSong, false);
    assert.equal('lyricTimings' in catalogItem.themeSong, false);
    assert.equal('styleTags' in catalogItem.themeSong, false);
    assert.equal('sunoUrl' in catalogItem.themeSong, false);

    // 确认字体字集采集通过 lyricsPaths 完整覆盖外置歌词汉字
    const { chars } = collectSiteCharacterProfile({
      catalog: { site: { title: 'Being 的世界' }, columns: [], episodes: [catalogItem] },
      transcriptPaths: [],
      lyricsPaths: [lyricsOut.lyricsPath],
      webSrcDir: path.join(os.tmpdir(), 'nonexistent-web-src'),
    });
    assert.ok(chars.includes('饕') && chars.includes('餮') && chars.includes('潮') === false);
    assert.ok(chars.includes('副') && chars.includes('表'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('prepareEpisodeWebFiles incremental cache reuses unchanged assets, invalidates on change, and honors force', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-inc-sync-'));
  try {
    const srcDir = path.join(tmpDir, 'src');
    const destDir = path.join(tmpDir, 'dest');
    const cachePath = path.join(tmpDir, 'cache', 'sync-media-cache.json');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, 'audio.mp3'), Buffer.from('mock-audio-v1'));
    fs.writeFileSync(path.join(srcDir, 'transcript.json'), '{"chapters":[]}');
    fs.writeFileSync(path.join(srcDir, 'cover.svg'), '<svg/>');

    const ep = {
      slug: 'ep-inc',
      files: { audio: 'audio.mp3', transcript: 'transcript.json', cover: 'cover.svg' },
    };

    const first = prepareEpisodeWebFiles(ep, srcDir, destDir);
    assert.equal(first.cacheStats.fullyReused, false);
    assert.equal(first.cacheStats.rebuiltAssets, 3);
    saveSyncCache({ version: SYNC_CACHE_VERSION, episodes: { 'ep-inc': first.cacheEntry } }, cachePath);

    // 写入孤儿旧文件与合法保留文件 lyrics.json，验证增量复用时清理孤儿且保留 lyrics.json
    fs.writeFileSync(path.join(destDir, 'orphan.tmp'), 'stale');
    fs.writeFileSync(path.join(destDir, 'lyrics.json'), '{"slug":"ep-inc","lyrics":"hi"}');

    const loadedCache = loadSyncCache(cachePath);
    const second = prepareEpisodeWebFiles(ep, srcDir, destDir, {
      cacheEntry: loadedCache.episodes['ep-inc'],
      preserveExtraFiles: ['lyrics.json'],
    });
    assert.equal(second.cacheStats.fullyReused, true);
    assert.equal(second.cacheStats.reusedAssets, 3);
    assert.equal(second.cacheStats.rebuiltAssets, 0);
    assert.equal(fs.existsSync(path.join(destDir, 'orphan.tmp')), false);
    assert.equal(fs.existsSync(path.join(destDir, 'lyrics.json')), true);

    // 仅修改 transcript.json 后，仅重建 transcript（1 项），其余 2 项继续复用
    fs.writeFileSync(path.join(srcDir, 'transcript.json'), '{"chapters":[{"id":"S01"}]}');
    const third = prepareEpisodeWebFiles(ep, srcDir, destDir, {
      cacheEntry: second.cacheEntry,
      preserveExtraFiles: ['lyrics.json'],
    });
    assert.equal(third.cacheStats.reusedAssets, 2);
    assert.equal(third.cacheStats.rebuiltAssets, 1);

    // force: true 强制全量重建
    const forced = prepareEpisodeWebFiles(ep, srcDir, destDir, {
      cacheEntry: third.cacheEntry,
      force: true,
    });
    assert.equal(forced.cacheStats.reusedAssets, 0);
    assert.equal(forced.cacheStats.rebuiltAssets, 3);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('runDeployPreflight validates multi-chunk fonts, lyrics.json contract, and 80%/100% capacity watermarks', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-p1-gates-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const publicDir = path.join(tmpDir, 'public');
    fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'fonts'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'media', 'ep-01'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(publicDir, 'fonts'), { recursive: true });

    const realHeadersPath = path.resolve(import.meta.dirname, '../../web/public/_headers');
    fs.copyFileSync(realHeadersPath, path.join(distDir, '_headers'));
    for (const sub of ['assets', 'fonts', 'media']) {
      fs.writeFileSync(path.join(distDir, sub, '404.html'), '404\n', 'utf8');
    }

    const h = (b) => createHash('sha256').update(b).digest('hex').slice(0, 8);
    const audioBuf = Buffer.from('audio-mp4');
    const trBuf = Buffer.from('{"chapters":[]}');
    const coverBuf = Buffer.from('webp');
    const lyricsBuf = Buffer.from(JSON.stringify({ slug: 'ep-01', lyrics: '测试歌词' }), 'utf8');
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'audio.mp4'), audioBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'transcript.json'), trBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'cover.webp'), coverBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'lyrics.json'), lyricsBuf);

    const makeBaseCatalog = (episodeOverrides = {}) => ({
      site: { title: 'Being 的世界', cfProject: 'being-podcast' },
      columns: [],
      episodes: [
        {
          slug: 'ep-01',
          episodeNumber: 1,
          title: '测试篇',
          audioUrl: `/media/ep-01/audio.mp4?v=${h(audioBuf)}`,
          coverUrl: `/media/ep-01/cover.webp?v=${h(coverBuf)}`,
          transcriptUrl: `/media/ep-01/transcript.json?v=${h(trBuf)}`,
          themeSong: {
            title: '测试歌',
            durationSec: 180,
            signatureLine: '测试歌词',
            tempoLabel: '90 BPM',
            hasLyrics: true,
            hasTimedLyrics: false,
            lyricsUrl: `/media/ep-01/lyrics.json?v=${h(lyricsBuf)}`,
          },
          ...episodeOverrides,
        },
      ],
    });

    const writeDistState = ({
      catalog,
      coreBytes = 80 * 1024,
      chunkBytes = 40 * 1024,
      preloadChunk = false,
      omitChunksCssLink = false,
    }) => {
      const catalogStr = JSON.stringify(catalog);
      fs.writeFileSync(path.join(distDir, 'data', 'catalog.json'), catalogStr, 'utf8');
      const catHash = h(Buffer.from(catalogStr, 'utf8'));
      const coreUrl = '/fonts/noto-serif-sc-core.11111111.woff2';
      const chunkUrl = '/fonts/noto-serif-sc-p01.22222222.woff2';
      const cssUrl = '/fonts/editorial-chunks.33333333.css';
      fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc-core.11111111.woff2'), Buffer.alloc(coreBytes));
      fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc-p01.22222222.woff2'), Buffer.alloc(chunkBytes));
      fs.writeFileSync(path.join(distDir, 'fonts', 'editorial-chunks.33333333.css'), '@font-face{}', 'utf8');
      fs.writeFileSync(
        path.join(publicDir, 'fonts', 'manifest.json'),
        JSON.stringify({
          strategy: 'static-chunks-v3',
          stale: false,
          editorial: { url: coreUrl, charCount: 450, charsHash: '11111111' },
          editorialChunks: [{ index: 1, url: chunkUrl, charCount: 220, charsHash: '22222222' }],
          editorialChunksCss: { url: cssUrl, bytes: 12, chunkCount: 1 },
          editorialLatin: [],
          mono: [],
        }),
        'utf8'
      );
      const indexHtml = `<!doctype html><head><title>Being 的世界</title><link rel="canonical" href="https://podcast.being.net.ai/"><meta name="description" content="d"><meta property="og:type" content="website"><meta property="og:url" content="https://podcast.being.net.ai/"><meta property="og:title" content="Being 的世界"><meta property="og:description" content="d"><meta property="og:image" content="https://podcast.being.net.ai/og-cover.png?v=2"><meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="i"><link rel="preload" href="/data/catalog.json?v=${catHash}" as="fetch">${
        preloadChunk ? `<link rel="preload" href="${chunkUrl}" as="font">` : ''
      }${
        omitChunksCssLink ? '' : `<link rel="stylesheet" href="${cssUrl}" media="print" onload="this.media='all'">`
      }<link rel="preload" href="/media/ep-01/cover.webp?v=${h(coverBuf)}" as="image"><style data-self-hosted-fonts="full"></style></head><body></body>`;
      fs.writeFileSync(path.join(distDir, 'index.html'), indexHtml, 'utf8');
      fs.writeFileSync(path.join(distDir, 'og-cover.png'), Buffer.from('png'));
      fs.mkdirSync(path.join(distDir, 'episode'), { recursive: true });
      for (const ep of catalog.episodes) {
        fs.writeFileSync(
          path.join(distDir, 'episode', `${ep.slug}.html`),
          renderEpisodeStaticHtml(indexHtml, { episode: ep, site: catalog.site }),
          'utf8'
        );
      }
      fs.writeFileSync(path.join(distDir, 'assets', 'index-abc12345.js'), `const v="${catHash}";`, 'utf8');
    };

    // 1. 干净多片按需字体 + 外置 lyrics.json 应零告警通过
    writeDistState({ catalog: makeBaseCatalog() });
    const okRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-podcast' },
      checkFontCoverage: false,
    });
    assert.equal(okRes.ok, true, `干净多片产物不应失败：${okRes.errors.join('; ')}`);
    assert.equal(okRes.warnings.length, 0);
    assert.equal(okRes.stats.extraChunkCount, 1);

    // 2. 达到 80% 黄灯水位（核心 > 105 KB / 单切片 > 52 KB / 达到 24 期）仅告警不阻断
    const baseEp = makeBaseCatalog().episodes[0];
    writeDistState({
      catalog: {
        site: { title: 'Being 的世界', cfProject: 'being-podcast' },
        columns: [],
        episodes: Array.from({ length: 24 }, (_, idx) => ({ ...baseEp, episodeNumber: idx + 1 })),
      },
      coreBytes: 110 * 1024,
      chunkBytes: 55 * 1024,
    });
    const warnRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-podcast' },
      checkFontCoverage: false,
    });
    assert.equal(warnRes.ok, true, `黄灯水位不应阻断：${warnRes.errors.join('; ')}`);
    assert.ok(warnRes.warnings.some((w) => w.includes('首屏核心中文字体')));
    assert.ok(warnRes.warnings.some((w) => w.includes('扩展字体切片')));
    assert.ok(warnRes.warnings.some((w) => w.includes('P2')));

    // 3. 突破红线（单切片 > 60 KB + 误 preload 切片 + 缺外置 CSS 引用 + catalog 重复内联全量歌词）必须阻断
    const badCatalog = makeBaseCatalog();
    badCatalog.episodes[0].themeSong.lyrics = '重复内联全量歌词';
    writeDistState({
      catalog: badCatalog,
      chunkBytes: 65 * 1024,
      preloadChunk: true,
      omitChunksCssLink: true,
    });
    const badRes = runDeployPreflight({
      distDir,
      publicDir,
      site: { cfProject: 'being-podcast' },
      checkFontCoverage: false,
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.some((e) => e.includes('超过 60 KB 红线')));
    assert.ok(badRes.errors.some((e) => e.includes('不得预加载按需正文扩展字体切片')));
    assert.ok(badRes.errors.some((e) => e.includes('未引用扩展字体样式表')));
    assert.ok(badRes.errors.some((e) => e.includes('重复内联全量歌词')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('runArchGates enforces unidirectional web layers, blocks proposal fragment tests and generate-demo regression', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-arch-gates-'));
  try {
    const write = (rel, content) => {
      const full = path.join(tmpDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };

    write('SourceCode/web/src/types/podcast.ts', 'export type TrackMode = "narration" | "music";\n');
    write('SourceCode/web/src/lib/audio.ts', 'import type { TrackMode } from "../types/podcast";\nexport const m: TrackMode = "music";\n');
    write('SourceCode/web/src/lib/routePreload.tsx', 'export const p = () => import("../pages/SpreadReaderPage");\n');
    write('SourceCode/pipeline/test/pipeline.test.mjs', 'export {};\n');
    write('bworkflow.yaml', 'version: "3.0.0"\nverify:\n  S4:\n    tests: node --test SourceCode/pipeline/test/pipeline.test.mjs\n');

    const clean = runArchGates({ rootDir: tmpDir, includePreflight: false });
    assert.equal(clean.ok, true, `干净分层不应报错：${clean.errors.join('; ')}`);

    // 注入四类违规：lib->context 反向依赖、types->lib、proposal 碎片测试、bworkflow.yaml 回流 generate-demo.mjs
    write('SourceCode/web/src/lib/bad.ts', 'import type { TrackMode } from "../context/PlayerContext";\n');
    write('SourceCode/web/src/types/bad.ts', 'import { x } from "../lib/audio";\n');
    write('SourceCode/web/e2e/proposal-0099-regression.spec.ts', 'export {};\n');
    write('bworkflow.yaml', 'verify:\n  S4:\n    quality-gates-passed: node SourceCode/pipeline/generate-demo.mjs\n');

    const broken = runArchGates({ rootDir: tmpDir, includePreflight: false });
    assert.equal(broken.ok, false);
    assert.ok(broken.errors.some((e) => e.includes('lib/bad.ts')));
    assert.ok(broken.errors.some((e) => e.includes('types/bad.ts')));
    assert.ok(broken.errors.some((e) => e.includes('proposal-0099-regression.spec.ts')));
    assert.ok(broken.errors.some((e) => e.includes('generate-demo.mjs')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('generateEpisodeOgImage and writeEpisodeOgImageFile emit 1200x630 JPEG cards and reuse incremental cache', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-og-card-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const destDir = path.join(tmpDir, 'public-media');
    fs.mkdirSync(distDir, { recursive: true });
    fs.mkdirSync(destDir, { recursive: true });

    const realCover = path.resolve(
      import.meta.dirname,
      '../../episodes/ep-01-small-foothold/dist/cover.png'
    );
    const hasRealCover = fs.existsSync(realCover);
    if (hasRealCover) {
      fs.copyFileSync(realCover, path.join(distDir, 'cover.png'));
    }

    const ep = {
      slug: 'ep-og-test',
      episodeNumber: 9,
      title: '为一种说不上来的共振落泪之后',
      summary: '一段关于真实在场与温柔共振的随记。',
      publishedAt: '2026-12-27',
      files: { cover: hasRealCover ? 'cover.png' : 'cover.svg' },
    };
    const site = {
      title: 'Being 的世界',
      enTitle: "BEING'S SMALL WORLD",
      cfDomain: 'podcast.being.net.ai',
    };
    const resolvedThemeSong = {
      title: '只要还在场',
      signatureLine: '只要还在场，心跳依然滚烫',
    };

    const first = writeEpisodeOgImageFile(ep, {
      site,
      distDir,
      destDir,
      coverPalette: { primary: [149, 108, 86], secondary: [108, 140, 160] },
      resolvedThemeSong,
    });
    assert.equal(first.ogFile, 'og.jpg');
    assert.equal(first.reused, false);
    assert.match(first.ogHash, /^[0-9a-f]{8}$/);

    const ogPath = path.join(destDir, 'og.jpg');
    const buf = fs.readFileSync(ogPath);
    assert.equal(buf[0], 0xff);
    assert.equal(buf[1], 0xd8);
    assert.equal(buf[2], 0xff);
    assert.ok(buf.length > 10 * 1024 && buf.length < 180 * 1024, `og.jpg 体积应合理：${buf.length} B`);

    // 相同元数据与封面指纹应直接命中增量缓存
    const second = writeEpisodeOgImageFile(ep, {
      site,
      distDir,
      destDir,
      coverPalette: { primary: [149, 108, 86], secondary: [108, 140, 160] },
      resolvedThemeSong,
      cacheEntry: { ogFile: first.ogFile, ogMetaFp: first.ogMetaFp },
    });
    assert.equal(second.reused, true);
    assert.equal(second.ogHash, first.ogHash);

    // 修改标题后应自动失效并重新生成
    const third = writeEpisodeOgImageFile(
      { ...ep, title: '换一个更凝练的新标题' },
      {
        site,
        distDir,
        destDir,
        coverPalette: { primary: [149, 108, 86], secondary: [108, 140, 160] },
        resolvedThemeSong,
        cacheEntry: { ogFile: first.ogFile, ogMetaFp: first.ogMetaFp },
      }
    );
    assert.equal(third.reused, false);
    assert.notEqual(third.ogHash, first.ogHash);

    // 直接调用 generateEpisodeOgImage 无封面也可优雅降级成纯暗房名片
    const fallbackOut = path.join(tmpDir, 'fallback-og.jpg');
    const fallbackRes = generateEpisodeOgImage({
      episode: ep,
      site,
      coverPath: '',
      outPath: fallbackOut,
    });
    assert.ok(fallbackRes && fallbackRes.width === 1200 && fallbackRes.height === 630);
    assert.ok(fs.existsSync(fallbackOut));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('renderEpisodeStaticHtml and injectCloudflareAnalytics rewrite OG tags, episode preloads, and defer beacon cleanly', () => {
  const baseHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <link rel="canonical" href="https://podcast.being.net.ai/" />
    <title>Being 的世界 · BEING'S SMALL WORLD</title>
    <meta name="description" content="全站简介" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://podcast.being.net.ai/" />
    <meta property="og:title" content="Being 的世界" />
    <meta property="og:description" content="全站简介" />
    <meta property="og:image" content="https://podcast.being.net.ai/og-cover.png?v=2" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Being 的世界" />
    <meta name="twitter:title" content="Being 的世界" />
    <meta name="twitter:description" content="全站简介" />
    <meta name="twitter:image" content="https://podcast.being.net.ai/og-cover.png?v=2" />
    <meta name="twitter:image:alt" content="Being 的世界" />
    <link rel="preload" href="/media/ep-09/cover-sm.webp?v=aaaaaaaa" as="image" media="(max-width: 767px)" type="image/webp" fetchpriority="high">
    <link rel="preload" href="/media/ep-09/cover.webp?v=bbbbbbbb" as="image" media="(min-width: 768px)" type="image/webp" fetchpriority="high">
  </head>
  <body><div id="root"></div></body>
</html>`;

  assert.equal(normalizeCfAnalyticsToken(''), '');
  assert.equal(normalizeCfAnalyticsToken('bad token with space'), '');
  assert.equal(normalizeCfAnalyticsToken('abc12345def67890'), 'abc12345def67890');

  const withAnalytics = injectCloudflareAnalytics(baseHtml, 'abc12345def67890');
  assert.equal(
    (withAnalytics.match(/static\.cloudflareinsights\.com\/beacon\.min\.js/g) || []).length,
    1
  );
  assert.ok(withAnalytics.includes('{"token":"abc12345def67890","spa":true}'));
  // 幂等校验：再次调用不重复注入
  const idempotent = injectCloudflareAnalytics(withAnalytics, 'abc12345def67890');
  assert.equal(
    (idempotent.match(/static\.cloudflareinsights\.com\/beacon\.min\.js/g) || []).length,
    1
  );

  const epHtml = renderEpisodeStaticHtml(withAnalytics, {
    episode: {
      slug: 'ep-03-demo',
      episodeNumber: 3,
      title: '和 AI 无负担聊起来的乐趣',
      summary: '一段测试摘要。',
      coverUrl: '/media/ep-03-demo/cover.webp?v=12345678',
      coverSmUrl: '/media/ep-03-demo/cover-sm.webp?v=87654321',
      ogImageUrl: '/media/ep-03-demo/og.jpg?v=abcdef12',
    },
    site: { title: 'Being 的世界', siteUrl: 'https://podcast.being.net.ai' },
  });

  assert.ok(epHtml.includes('<title>和 AI 无负担聊起来的乐趣 · Being 的世界</title>'));
  assert.ok(epHtml.includes('href="https://podcast.being.net.ai/episode/ep-03-demo"'));
  assert.ok(epHtml.includes('property="og:type" content="article"'));
  assert.ok(
    epHtml.includes('property="og:image" content="https://podcast.being.net.ai/media/ep-03-demo/og.jpg?v=abcdef12"')
  );
  assert.ok(epHtml.includes('property="og:image:type" content="image/jpeg"'));
  assert.ok(epHtml.includes('itemprop="image" content="https://podcast.being.net.ai/media/ep-03-demo/og.jpg?v=abcdef12"'));
  assert.ok(epHtml.includes('href="/media/ep-03-demo/cover-sm.webp?v=87654321"'));
  assert.ok(epHtml.includes('href="/media/ep-03-demo/cover.webp?v=12345678"'));
  assert.ok(!epHtml.includes('/media/ep-09/cover.webp'));
  assert.equal(
    (epHtml.match(/static\.cloudflareinsights\.com\/beacon\.min\.js/g) || []).length,
    1
  );
});

test('runDeployPreflight blocks missing episode OG HTML, 308 directory HTML, oversized OG image, and broken analytics beacon', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-og-gates-'));
  try {
    const distDir = path.join(tmpDir, 'dist');
    const publicDir = path.join(tmpDir, 'public');
    fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'fonts'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'media', 'ep-01'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'episode'), { recursive: true });
    fs.mkdirSync(path.join(publicDir, 'fonts'), { recursive: true });

    const realHeadersPath = path.resolve(import.meta.dirname, '../../web/public/_headers');
    fs.copyFileSync(realHeadersPath, path.join(distDir, '_headers'));
    for (const sub of ['assets', 'fonts', 'media']) {
      fs.writeFileSync(path.join(distDir, sub, '404.html'), '404\n', 'utf8');
    }

    const h = (b) => createHash('sha256').update(b).digest('hex').slice(0, 8);
    const audioBuf = Buffer.from('audio-mp4');
    const trBuf = Buffer.from('{"chapters":[]}');
    const coverBuf = Buffer.from('webp');
    const ogBuf = Buffer.alloc(190 * 1024, 1); // exceeds 180 KB limit
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'audio.mp4'), audioBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'transcript.json'), trBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'cover.webp'), coverBuf);
    fs.writeFileSync(path.join(distDir, 'media', 'ep-01', 'og.jpg'), ogBuf);

    const catalog = {
      site: { title: 'Being 的世界', cfProject: 'being-podcast', cfAnalyticsToken: 'validtoken123456' },
      columns: [],
      episodes: [
        {
          slug: 'ep-01',
          episodeNumber: 1,
          title: '测试篇',
          audioUrl: `/media/ep-01/audio.mp4?v=${h(audioBuf)}`,
          coverUrl: `/media/ep-01/cover.webp?v=${h(coverBuf)}`,
          ogImageUrl: `/media/ep-01/og.jpg?v=${h(ogBuf)}`,
          transcriptUrl: `/media/ep-01/transcript.json?v=${h(trBuf)}`,
        },
      ],
    };
    const catalogStr = JSON.stringify(catalog);
    fs.writeFileSync(path.join(distDir, 'data', 'catalog.json'), catalogStr, 'utf8');
    const catHash = h(Buffer.from(catalogStr, 'utf8'));

    fs.writeFileSync(
      path.join(distDir, 'index.html'),
      `<!doctype html><head><link rel="preload" href="/data/catalog.json?v=${catHash}" as="fetch"><style data-self-hosted-fonts="full"></style></head><body></body>`,
      'utf8'
    );
    fs.writeFileSync(path.join(distDir, 'assets', 'index-abc12345.js'), `const v="${catHash}";`, 'utf8');
    fs.writeFileSync(path.join(distDir, 'fonts', 'noto-serif-sc.11111111.woff2'), Buffer.from('woff2'));
    fs.writeFileSync(
      path.join(publicDir, 'fonts', 'manifest.json'),
      JSON.stringify({
        stale: false,
        editorial: { url: '/fonts/noto-serif-sc.11111111.woff2', charCount: 100, charsHash: '11111111' },
        editorialLatin: [],
        mono: [],
      }),
      'utf8'
    );
    // 故意制造目录式 index.html 以验证 308 门禁拦截，且故意不放 dist/og-cover.png 与平铺 ep-01.html
    fs.mkdirSync(path.join(distDir, 'episode', 'ep-01'), { recursive: true });
    fs.writeFileSync(path.join(distDir, 'episode', 'ep-01', 'index.html'), 'bad', 'utf8');

    const badRes = runDeployPreflight({
      distDir,
      publicDir,
      site: catalog.site,
      checkFontCoverage: false,
    });
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.some((e) => e.includes('OG 分享图超过 180 KB 红线')));
    assert.ok(badRes.errors.some((e) => e.includes('dist/og-cover.png')));
    assert.ok(badRes.errors.some((e) => e.includes('308 尾斜杠重定向')));
    assert.ok(badRes.errors.some((e) => e.includes('缺少静态 OG 入口页')));
    assert.ok(badRes.errors.some((e) => e.includes('Cloudflare Web Analytics beacon')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('analytics-report aggregates RUM pageloads, resolves Chinese episode titles, converts Web Vitals us->ms, and formats auth guidance', () => {
  const parsed = parseAnalyticsArgs(['--days', '30', '--host', 'PODCAST.BEING.NET.AI', '--json', '--limit', '5', '--no-html']);
  assert.equal(parsed.days, 30);
  assert.equal(parsed.host, 'podcast.being.net.ai');
  assert.equal(parsed.json, true);
  assert.equal(parsed.limit, 5);
  assert.equal(parsed.writeHtml, false);

  const summary = buildAnalyticsSummary({
    host: 'podcast.being.net.ai',
    days: 7,
    since: '2026-12-21T00:00:00.000Z',
    until: '2026-12-28T00:00:00.000Z',
    dailyRows: [
      { count: 40, sum: { visits: 22 }, dimensions: { date: '2026-12-27' } },
      { count: 15, sum: { visits: 10 }, dimensions: { date: '2026-12-26' } },
    ],
    pathRows: [
      { count: 18, sum: { visits: 12 }, dimensions: { requestPath: '/episode/ep-09-still-on-the-pitch' } },
      { count: 5, sum: { visits: 3 }, dimensions: { requestPath: '/episode/ep-09-still-on-the-pitch.html' } },
      { count: 20, sum: { visits: 14 }, dimensions: { requestPath: '/' } },
      { count: 12, sum: { visits: 8 }, dimensions: { requestPath: '/episode/ep-01-small-foothold/' } },
    ],
    refererRows: [
      { count: 30, sum: { visits: 18 }, dimensions: { refererHost: '' } },
      { count: 25, sum: { visits: 14 }, dimensions: { refererHost: 'www.being.net.ai' } },
    ],
    deviceRows: [
      { count: 36, dimensions: { deviceType: 'mobile' } },
      { count: 19, dimensions: { deviceType: 'desktop' } },
    ],
    vitalsRow: {
      quantiles: {
        largestContentfulPaintP50: 1_240_000,
        largestContentfulPaintP75: 1_890_000,
        interactionToNextPaintP50: 48_000,
        interactionToNextPaintP75: 112_000,
        cumulativeLayoutShiftP50: 0.004,
        cumulativeLayoutShiftP75: 0.021,
        timeToFirstByteP50: 120_000,
        timeToFirstByteP75: 245_000,
      },
    },
    episodes: [
      { slug: 'ep-09-still-on-the-pitch', episodeNumber: 9, title: '为一种说不上来的共振落泪之后' },
      { slug: 'ep-01-small-foothold', episodeNumber: 1, title: 'AI 很快，我所能确认的落脚点很小' },
    ],
  });

  assert.equal(summary.totals.pageViews, 55);
  assert.equal(summary.totals.visits, 32);
  assert.equal(summary.daily[0].date, '2026-12-26');
  assert.equal(summary.topEpisodes[0].slug, 'ep-09-still-on-the-pitch');
  assert.equal(summary.topEpisodes[0].pageViews, 23); // merged .html and clean path
  assert.equal(summary.topEpisodes[0].label, 'NO.09 为一种说不上来的共振落泪之后');
  assert.equal(summary.topReferers[0].referer, '(直接访问 / 微信卡片)');
  assert.equal(summary.webVitals.lcpP75Ms, 1890);
  assert.equal(summary.webVitals.inpP75Ms, 112);
  assert.equal(summary.webVitals.clsP75, 0.021);
  assert.equal(summary.webVitals.ttfbP75Ms, 245);

  const report = formatAnalyticsReport(summary);
  assert.ok(report.includes('NO.09 为一种说不上来的共振落泪之后'));
  assert.ok(report.includes('LCP 1240ms / 1890ms'));
  assert.ok(report.includes('www.being.net.ai'));

  const authMsg = formatAuthHelpMessage('podcast.being.net.ai');
  assert.ok(authMsg.includes('Account Analytics -> Read'));
  assert.ok(authMsg.includes('podcast.being.net.ai'));

  const htmlPath7d = resolveReportHtmlPath({
    outDir: path.join(os.tmpdir(), 'bp-reports'),
    days: 7,
    nowDate: new Date('2026-12-28T07:00:00.000Z'),
  });
  assert.ok(htmlPath7d.endsWith(path.join('bp-reports', '2026-12-28.html')));
  const htmlPath30d = resolveReportHtmlPath({
    outDir: path.join(os.tmpdir(), 'bp-reports'),
    days: 30,
    nowDate: new Date('2026-12-28T07:00:00.000Z'),
  });
  assert.ok(htmlPath30d.endsWith(path.join('bp-reports', '2026-12-28-30d.html')));

  const html = renderAnalyticsHtmlReport(summary, { nowDate: new Date('2026-12-28T07:00:00.000Z') });
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('NO.09'));
  assert.ok(html.includes('为一种说不上来的共振落泪之后'));
  assert.ok(html.includes('1890 ms'));
  assert.ok(html.includes('<svg'));
  assert.ok(!html.includes('fonts.googleapis.com'));
});
