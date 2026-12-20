import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { episodeDir, readJson, resolveFfmpeg, resolveTtsPython, writeJson } from './lib/paths.mjs';
import { findAssetThemeSong, probeAudioDurationSec } from './mix-episode.mjs';

const TOKEN_RE = /[A-Za-z0-9]+|[\p{L}\p{N}]/gu;
const HAS_ENGLISH_WORD_RE = /[A-Za-z]{2,}/;
const round2 = (n) => Math.round(n * 100) / 100;

const PYTHON_TRANSCRIBE_SONG = `
import json
import sys
from faster_whisper import WhisperModel

audio_path = sys.argv[1]
model_name = sys.argv[2]
language = sys.argv[3]
prompt_text = sys.argv[4]

try:
    model = WhisperModel(model_name, device="cuda", compute_type="float16")
except Exception as e:
    print(f"CUDA unavailable, falling back to CPU int8: {e}", file=sys.stderr)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")

lang_arg = None if language == "auto" else language

segments, info = model.transcribe(
    audio_path,
    language=lang_arg,
    word_timestamps=True,
    initial_prompt=prompt_text or None,
    condition_on_previous_text=False,
    vad_filter=False,
)

words = []
for seg in segments:
    for w in seg.words or []:
        if w.start is None or w.end is None:
            continue
        words.append({
            "word": w.word,
            "start": round(float(w.start), 3),
            "end": round(float(w.end), 3),
        })

payload = {
    "language": getattr(info, "language", None),
    "duration": round(float(getattr(info, "duration", 0.0) or 0.0), 3),
    "words": words,
}
print("__ALIGN_THEME_SONG_JSON__" + json.dumps(payload, ensure_ascii=False))
`;

function parseArgs(argv) {
  const out = {
    slug: '',
    audio: '',
    lyrics: '',
    out: '',
    model: 'large-v3-turbo',
    language: '',
    home: '',
    wordsJson: '',
    check: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--audio') out.audio = argv[++i] || '';
    else if (arg === '--lyrics') out.lyrics = argv[++i] || '';
    else if (arg === '--out') out.out = argv[++i] || '';
    else if (arg === '--model') out.model = argv[++i] || 'large-v3-turbo';
    else if (arg === '--language') out.language = argv[++i] || '';
    else if (arg === '--home') out.home = argv[++i] || '';
    else if (arg === '--words-json') out.wordsJson = argv[++i] || '';
    else if (arg === '--check') out.check = true;
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
}

export function sha256File(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

/**
 * Extract pure lyric text lines (excluding blank lines and standalone [Section] headers),
 * matching sync-site.mjs and LyricsView.tsx verbatim.
 */
export function extractLyricLines(rawLyrics) {
  if (typeof rawLyrics !== 'string') return [];
  return rawLyrics
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => Boolean(line) && !/^\[[^\]]+\]$/.test(line));
}

function tokenizeAlignable(text) {
  const raw = String(text || '').match(TOKEN_RE) || [];
  return raw.map((tok) => tok.normalize('NFKC').toLowerCase());
}

/**
 * Validate a theme-song-timeline.json object against the exact contract enforced by sync-site.mjs.
 */
export function validateLyricTimeline(timeline, { audioSha256 = '', durationSec = 0 } = {}) {
  const errors = [];
  if (!timeline || typeof timeline !== 'object') {
    return { ok: false, lineCount: 0, errors: ['时间轴文件为空或不是合法 JSON 对象'] };
  }
  const lines = extractLyricLines(timeline.lyrics);
  if (lines.length === 0) {
    errors.push('lyrics 未包含任何有效歌词行');
  }
  if (!Array.isArray(timeline.lyricTimings)) {
    errors.push('lyricTimings 缺失或不是数组');
  } else if (timeline.lyricTimings.length !== lines.length) {
    errors.push(`歌词行数（${lines.length}）与时间轴条数（${timeline.lyricTimings.length}）不一致`);
  } else {
    let previousEnd = 0;
    timeline.lyricTimings.forEach((range, idx) => {
      if (!Array.isArray(range) || range.length !== 2) {
        errors.push(`第 ${idx + 1} 行时间区间格式错误`);
        return;
      }
      const [start, end] = range;
      if (!Number.isFinite(start) || !Number.isFinite(end)) {
        errors.push(`第 ${idx + 1} 行起止时间不是有限数字`);
        return;
      }
      if (start < previousEnd) {
        errors.push(`第 ${idx + 1} 行起始时间 ${start} 早于上一行结束时间 ${previousEnd}`);
      }
      if (end <= start) {
        errors.push(`第 ${idx + 1} 行结束时间 ${end} 未大于起始时间 ${start}`);
      }
      if (durationSec > 0 && end > durationSec) {
        errors.push(`第 ${idx + 1} 行结束时间 ${end} 超过音频时长 ${durationSec}`);
      }
      previousEnd = end;
    });
  }
  if (audioSha256 && timeline.audioSha256 !== audioSha256) {
    errors.push(`audioSha256 不匹配（期望 ${audioSha256.slice(0, 12)}…，实际 ${String(timeline.audioSha256 || '').slice(0, 12)}…）`);
  }
  return { ok: errors.length === 0, lineCount: lines.length, errors };
}

function flattenAsrWords(asrWords, durationSec) {
  const cleaned = [];
  for (const entry of Array.isArray(asrWords) ? asrWords : []) {
    const rawStart = Number(entry?.start);
    const rawEnd = Number(entry?.end);
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) continue;
    if (rawEnd < rawStart || rawStart < 0) continue;
    const clampedEnd = durationSec > 0 ? Math.min(rawEnd, durationSec) : rawEnd;
    if (durationSec > 0 && rawStart >= durationSec) continue;

    const pieces = tokenizeAlignable(entry?.word || '');
    if (pieces.length === 0) continue;

    // Whisper occasionally stretches the first word after an instrumental intro across the whole intro.
    const maxPlausibleSpan = Math.max(2.6, pieces.length * 1.15);
    const effectiveStart =
      clampedEnd - rawStart > maxPlausibleSpan
        ? Math.max(rawStart, clampedEnd - Math.max(1.2, pieces.length * 0.45))
        : rawStart;
    const span = Math.max(0, clampedEnd - effectiveStart);
    const totalWeight = pieces.reduce((sum, p) => sum + p.length, 0) || pieces.length;

    let cursor = 0;
    for (const piece of pieces) {
      const s = effectiveStart + (span * cursor) / totalWeight;
      cursor += piece.length;
      const e = effectiveStart + (span * cursor) / totalWeight;
      cleaned.push({ norm: piece, start: s, end: Math.max(s, e) });
    }
  }
  cleaned.sort((a, b) => a.start - b.start);
  return cleaned;
}

function pickDensestCluster(matches, maxWindowSec = 10.5) {
  if (matches.length <= 1) return matches;
  let bestStart = 0;
  let bestEnd = 0;
  let left = 0;
  for (let right = 0; right < matches.length; right += 1) {
    while (matches[right].end - matches[left].start > maxWindowSec && left < right) {
      left += 1;
    }
    const curCount = right - left + 1;
    const bestCount = bestEnd - bestStart + 1;
    if (
      curCount > bestCount ||
      (curCount === bestCount &&
        matches[right].end - matches[left].start < matches[bestEnd].end - matches[bestStart].start)
    ) {
      bestStart = left;
      bestEnd = right;
    }
  }
  return matches.slice(bestStart, bestEnd + 1);
}

/**
 * Globally align canonical lyric lines to Whisper ASR word timestamps in strict chronological order,
 * supporting repeated choruses, bilingual Chinese/English lines, instrumental gaps, and sync-site invariants.
 */
export function alignLyricsToAsrWords({ lyrics, asrWords, durationSec = 0 }) {
  const lines = extractLyricLines(lyrics);
  if (lines.length === 0) {
    throw new Error('歌词文本为空，无法生成时间轴。');
  }

  const lineTokenLists = lines.map((line) => tokenizeAlignable(line));
  const targetTokens = [];
  lineTokenLists.forEach((tokens, lineIdx) => {
    tokens.forEach((norm, tokIdxInLine) => {
      targetTokens.push({ lineIdx, tokIdxInLine, norm });
    });
  });

  const asrTokens = flattenAsrWords(asrWords, durationSec);
  const maxAsrEnd = asrTokens.length > 0 ? Math.max(...asrTokens.map((t) => t.end)) : 0;
  const effectiveDuration =
    Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : Math.max(maxAsrEnd + 1, lines.length * 3);

  // Global monotonic LCS over flattened song tokens
  const N = targetTokens.length;
  const M = asrTokens.length;
  const matchesByLine = Array.from({ length: lines.length }, () => []);

  if (N > 0 && M > 0) {
    const stride = M + 1;
    const dp = new Int32Array((N + 1) * stride);
    for (let i = N - 1; i >= 0; i -= 1) {
      const tNorm = targetTokens[i].norm;
      const rowOffset = i * stride;
      const nextRowOffset = (i + 1) * stride;
      for (let j = M - 1; j >= 0; j -= 1) {
        if (tNorm === asrTokens[j].norm) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < N && j < M) {
      const rowOffset = i * stride;
      const nextRowOffset = (i + 1) * stride;
      if (
        targetTokens[i].norm === asrTokens[j].norm &&
        dp[rowOffset + j] === dp[nextRowOffset + j + 1] + 1
      ) {
        matchesByLine[targetTokens[i].lineIdx].push({
          tokIdxInLine: targetTokens[i].tokIdxInLine,
          start: asrTokens[j].start,
          end: asrTokens[j].end,
        });
        i += 1;
        j += 1;
      } else if (dp[rowOffset + j + 1] >= dp[nextRowOffset + j]) {
        j += 1;
      } else {
        i += 1;
      }
    }
  }

  // Per-line temporal clustering and anchor selection
  const anchors = new Array(lines.length).fill(null);
  let rateSum = 0;
  let rateCount = 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const totalToks = Math.max(1, lineTokenLists[idx].length);
    const cluster = pickDensestCluster(matchesByLine[idx], 10.5);
    const minMatches = totalToks <= 2 ? 1 : Math.max(2, Math.ceil(totalToks * 0.28));
    if (cluster.length < minMatches) continue;

    const first = cluster[0];
    const last = cluster[cluster.length - 1];
    const coveredSpanToks = Math.max(1, last.tokIdxInLine - first.tokIdxInLine + 1);
    const rawSpanSec = Math.max(0.15, last.end - first.start);
    const localSecPerTok = Math.min(0.75, Math.max(0.18, rawSpanSec / coveredSpanToks));

    if (coveredSpanToks >= 2) {
      rateSum += localSecPerTok;
      rateCount += 1;
    }

    const leadPad = Math.min(2.2, first.tokIdxInLine * localSecPerTok);
    const tailToks = Math.max(0, totalToks - 1 - last.tokIdxInLine);
    const tailPad = Math.min(2.2, tailToks * localSecPerTok);

    const start = Math.max(0, first.start - leadPad);
    const end = Math.min(effectiveDuration, Math.max(start + 0.15, last.end + tailPad));
    anchors[idx] = {
      start,
      end,
      rawStart: first.start,
      rawEnd: last.end,
      matchedTokens: cluster.length,
      totalTokens: totalToks,
    };
  }

  const avgSecPerTok = rateCount > 0 ? rateSum / rateCount : 0.36;

  // Enforce monotonic non-overlapping order among adjacent anchors
  let lastAnchorIdx = -1;
  for (let idx = 0; idx < lines.length; idx += 1) {
    const cur = anchors[idx];
    if (!cur) continue;
    if (lastAnchorIdx >= 0) {
      const prev = anchors[lastAnchorIdx];
      if (cur.start < prev.end) {
        const boundary =
          cur.rawStart >= prev.rawEnd
            ? (prev.rawEnd + cur.rawStart) / 2
            : Math.max(prev.start + 0.1, Math.min(cur.end - 0.1, (prev.end + cur.start) / 2));
        prev.end = Math.max(prev.start + 0.1, boundary);
        cur.start = Math.min(cur.end - 0.1, prev.end);
      }
    }
    lastAnchorIdx = idx;
  }

  // Interpolate unanchored runs between strong anchors
  const ranges = anchors.map((a) => (a ? [a.start, a.end] : null));
  let cursor = 0;
  while (cursor < lines.length) {
    if (ranges[cursor]) {
      cursor += 1;
      continue;
    }
    let runEnd = cursor;
    while (runEnd + 1 < lines.length && !ranges[runEnd + 1]) {
      runEnd += 1;
    }

    const runWeights = [];
    let weightSum = 0;
    for (let k = cursor; k <= runEnd; k += 1) {
      const w = Math.max(1, lineTokenLists[k].length);
      runWeights.push(w);
      weightSum += w;
    }

    const leftBound = cursor > 0 ? ranges[cursor - 1][1] : 0;
    const rightBound = runEnd + 1 < lines.length ? ranges[runEnd + 1][0] : effectiveDuration;
    const avail = Math.max(0.1 * runWeights.length, rightBound - leftBound);
    const estDur = Math.max(0.5 * runWeights.length, weightSum * avgSecPerTok);

    let segStart = leftBound;
    let segSpan = avail;
    if (cursor === 0 && runEnd + 1 < lines.length) {
      // Unanchored leading lines sit just before the first vocal anchor, preserving instrumental intro.
      segSpan = Math.min(avail, estDur);
      segStart = Math.max(0, rightBound - segSpan);
    } else if (cursor > 0 && runEnd === lines.length - 1) {
      // Unanchored trailing lines sit right after the last vocal anchor, preserving instrumental outro.
      segSpan = Math.min(avail, estDur);
      segStart = leftBound;
    } else if (cursor > 0 && runEnd + 1 < lines.length && avail > estDur * 2.2) {
      // Avoid stretching a single missed line across a long instrumental interlude.
      segSpan = Math.min(avail, estDur * 1.25);
      segStart = leftBound + (avail - segSpan) / 2;
    }

    let acc = 0;
    for (let offset = 0; offset < runWeights.length; offset += 1) {
      const s = segStart + (segSpan * acc) / weightSum;
      acc += runWeights[offset];
      const e = segStart + (segSpan * acc) / weightSum;
      ranges[cursor + offset] = [s, Math.max(s + 0.1, e)];
    }
    cursor = runEnd + 1;
  }

  // Final rounding and strict invariant clamping (start >= prevEnd, end > start, end <= effectiveDuration)
  const minStep = 0.05;
  const maxEndCap = round2(effectiveDuration);
  const rounded = ranges.map(([s, e]) => [round2(Math.max(0, s)), round2(Math.min(maxEndCap, e))]);

  for (let idx = 0; idx < rounded.length; idx += 1) {
    const remaining = rounded.length - 1 - idx;
    const prevEnd = idx > 0 ? rounded[idx - 1][1] : 0;
    const maxAllowedStart = round2(Math.max(0, maxEndCap - (remaining + 1) * minStep));
    let s = Math.max(prevEnd, rounded[idx][0]);
    if (s > maxAllowedStart) s = maxAllowedStart;

    const maxAllowedEnd = round2(Math.max(s + minStep, maxEndCap - remaining * minStep));
    let e = Math.max(round2(s + minStep), rounded[idx][1]);
    if (e > maxAllowedEnd) e = maxAllowedEnd;
    if (e > maxEndCap) e = maxEndCap;
    if (s >= e) s = round2(Math.max(0, e - minStep));

    rounded[idx] = [round2(s), round2(e)];
  }

  // Backward pass if clamping pushed any range past its predecessor
  for (let idx = rounded.length - 2; idx >= 0; idx -= 1) {
    if (rounded[idx][1] > rounded[idx + 1][0]) {
      rounded[idx][1] = rounded[idx + 1][0];
      if (rounded[idx][0] >= rounded[idx][1]) {
        rounded[idx][0] = round2(Math.max(0, rounded[idx][1] - minStep));
      }
    }
  }

  const anchoredLines = anchors.filter(Boolean).length;
  return {
    lines,
    lyricTimings: rounded,
    stats: {
      totalLines: lines.length,
      anchoredLines,
      interpolatedLines: lines.length - anchoredLines,
      anchorRatio: round2(anchoredLines / lines.length),
      asrTokens: asrTokens.length,
    },
  };
}

function transcribeThemeSong({ audioPath, model, language, lyrics, home }) {
  const { python } = resolveTtsPython(home);
  const lines = extractLyricLines(lyrics);
  const promptText = lines.slice(0, 16).join(' ');
  const langArg =
    language || (HAS_ENGLISH_WORD_RE.test(lines.join(' ')) ? 'auto' : 'zh');

  console.log(
    `正在用 faster-whisper（${model} / language=${langArg}）转写歌曲：${audioPath} ...`
  );
  const stdout = execFileSync(
    python,
    ['-c', PYTHON_TRANSCRIBE_SONG, audioPath, model, langArg, promptText],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  const marker = '__ALIGN_THEME_SONG_JSON__';
  const markerLine = stdout
    .split(/\r?\n/)
    .find((line) => line.startsWith(marker));
  if (!markerLine) {
    throw new Error('faster-whisper 未返回有效的对齐 JSON 结果。');
  }
  return JSON.parse(markerLine.slice(marker.length));
}

function resolveEpisodeSongInputs(slug, args) {
  const epRoot = episodeDir(slug);
  const assetsDir = path.join(epRoot, 'assets');
  const distDir = path.join(epRoot, 'dist');
  const episodeJsonPath = path.join(epRoot, 'episode.json');
  const ep = fs.existsSync(episodeJsonPath) ? readJson(episodeJsonPath) : null;

  const distMp3 = path.join(distDir, ep?.files?.themeSong || 'theme-song.mp3');
  const assetSong = findAssetThemeSong(assetsDir);

  let audioPath = args.audio ? path.resolve(args.audio) : '';
  if (!audioPath) {
    if (fs.existsSync(distMp3)) {
      audioPath = distMp3;
    } else if (assetSong?.audioPath) {
      audioPath = assetSong.audioPath;
      if (assetSong.ext !== '.mp3') {
        console.warn(
          `注意：当前读取的是 ${path.basename(audioPath)}，尚未生成 dist/theme-song.mp3；请先运行 mix-episode.mjs 再重跑本脚本以确保 SHA-256 一致。`
        );
      }
    }
  }

  let lyrics = '';
  if (args.lyrics) {
    lyrics = fs.readFileSync(path.resolve(args.lyrics), 'utf8').trim();
  } else if (assetSong?.meta?.lyrics) {
    lyrics = String(assetSong.meta.lyrics).trim();
  } else if (ep?.themeSong?.lyrics) {
    lyrics = String(ep.themeSong.lyrics).trim();
  }

  const outPath = args.out
    ? path.resolve(args.out)
    : path.join(assetsDir, 'theme-song-timeline.json');

  const metaDuration =
    (typeof ep?.themeSong?.durationSec === 'number' && ep.themeSong.durationSec > 0
      ? ep.themeSong.durationSec
      : 0) ||
    (typeof assetSong?.meta?.durationSec === 'number' && assetSong.meta.durationSec > 0
      ? assetSong.meta.durationSec
      : 0);

  return { epRoot, audioPath, lyrics, outPath, metaDuration };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error(
      '用法：node SourceCode/pipeline/align-theme-song.mjs --slug <slug> [--model large-v3-turbo] [--language zh|en|auto] [--check] [--dry-run]'
    );
    process.exit(2);
  }

  const { audioPath, lyrics, outPath, metaDuration } = resolveEpisodeSongInputs(args.slug, args);
  if (!audioPath || !fs.existsSync(audioPath)) {
    console.error(`找不到配套音乐音频文件（${args.slug}）：请先完成 Suno 录音或运行 mix-episode.mjs。`);
    process.exit(1);
  }

  const audioSha256 = sha256File(audioPath);
  const probedDur = probeAudioDurationSec(audioPath, resolveFfmpeg());
  const durationSec =
    probedDur && probedDur > 0 ? probedDur : metaDuration;

  if (args.check) {
    if (!fs.existsSync(outPath)) {
      console.error(`缺少歌词时间轴文件：${outPath}`);
      process.exit(1);
    }
    const existing = readJson(outPath);
    const checkRes = validateLyricTimeline(existing, { audioSha256, durationSec });
    if (!checkRes.ok) {
      console.error(`歌词时间轴校验未通过（${outPath}）：`);
      for (const err of checkRes.errors) console.error(`  - ${err}`);
      process.exit(1);
    }
    console.log(
      `歌词时间轴校验通过：${outPath}（${checkRes.lineCount} 行，SHA-256 匹配 ${path.basename(audioPath)}）`
    );
    return;
  }

  if (!lyrics) {
    console.error(`找不到配套音乐歌词（${args.slug}）：请检查 assets/theme-song.json 或 episode.json，或传 --lyrics <file>。`);
    process.exit(1);
  }

  let asrWords = [];
  let asrDuration = durationSec;
  if (args.wordsJson) {
    const raw = readJson(path.resolve(args.wordsJson));
    asrWords = Array.isArray(raw) ? raw : Array.isArray(raw?.words) ? raw.words : [];
    if (!asrDuration && typeof raw?.duration === 'number') asrDuration = raw.duration;
  } else {
    const asrRes = transcribeThemeSong({
      audioPath,
      model: args.model,
      language: args.language,
      lyrics,
      home: args.home,
    });
    asrWords = asrRes.words || [];
    if (!asrDuration && asrRes.duration > 0) asrDuration = asrRes.duration;
  }

  const aligned = alignLyricsToAsrWords({
    lyrics,
    asrWords,
    durationSec: asrDuration,
  });

  const payload = {
    audioSha256,
    lyrics,
    lyricTimings: aligned.lyricTimings,
  };

  const checkRes = validateLyricTimeline(payload, { audioSha256, durationSec: asrDuration });
  if (!checkRes.ok) {
    console.error('生成的时间轴未通过校验：');
    for (const err of checkRes.errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(
    `对齐完成：${aligned.stats.totalLines} 行歌词（强锚点 ${aligned.stats.anchoredLines} 行，插值 ${aligned.stats.interpolatedLines} 行，ASR 词元 ${aligned.stats.asrTokens} 个）`
  );
  if (aligned.stats.anchorRatio < 0.65) {
    console.warn(
      `注意：歌词直接命中率偏低（${Math.round(aligned.stats.anchorRatio * 100)}%），建议抽听核对起止时间或切换 --language 参数重试。`
    );
  }

  if (args.dryRun) {
    aligned.lines.forEach((line, idx) => {
      const [s, e] = aligned.lyricTimings[idx];
      console.log(`  ${String(idx + 1).padStart(2, '0')}. [${s.toFixed(2).padStart(6)} - ${e.toFixed(2).padStart(6)}] ${line}`);
    });
    console.log('[dry-run] 未写入文件。');
    return;
  }

  writeJson(outPath, payload);
  console.log(`已写入歌词时间轴：${outPath}`);
  console.log(`下一步：node SourceCode/pipeline/sync-site.mjs`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
