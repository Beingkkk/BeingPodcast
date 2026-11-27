import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildContinuousScript,
  formatSid,
  lintScriptForTTS,
  parsePodcastScript,
  splitSentences,
} from '../lib/script-parser.mjs';
import { buildEpisodeTranscript } from '../lib/timeline.mjs';
import { readWavDurationSec, writePcmWav } from '../lib/wav-utils.mjs';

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
  assert.equal(res.wordCount, 3);
  assert.equal(res.transcript.chapters[0].start, 2.0);
  assert.equal(res.transcript.chapters[1].start, 8.5);
  assert.equal(res.transcript.chapters[1].paragraphs[0].sentences[0].start, 8.7);
  assert.equal(res.transcript.chapters[1].paragraphs[0].sentences[0].words[0].s, 8.7);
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
