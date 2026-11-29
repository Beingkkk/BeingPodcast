const round3 = (n) => Math.round(n * 1000) / 1000;
const TOKEN_PATTERN = /[A-Za-z0-9]+|./gu;
const ALIGNABLE_TOKEN_RE = /[\p{L}\p{N}]/u;

function isAlignableToken(tok) {
  return ALIGNABLE_TOKEN_RE.test(tok);
}

function normalizeToken(tok) {
  return tok.normalize('NFKC').toLowerCase();
}

/**
 * Align noisy ASR word tokens back onto exact canonical script sentence text,
 * dropping hallucinations and corrupted punctuation while keeping monotonic timing.
 */
export function alignWordsToSentenceText(
  sentenceText,
  rawWords,
  { start = 0, end = start, sceneOffset = 0 } = {}
) {
  if (!Array.isArray(rawWords) || rawWords.length === 0) {
    return [];
  }

  const displayTokens = String(sentenceText || '').match(TOKEN_PATTERN) || [];
  if (displayTokens.length === 0) {
    return [];
  }

  const winStart = Number.isFinite(start) ? start : 0;
  const winEnd = Math.max(winStart, Number.isFinite(end) ? end : winStart);

  const targetItems = [];
  displayTokens.forEach((tok, dispIdx) => {
    if (isAlignableToken(tok)) {
      targetItems.push({ dispIdx, norm: normalizeToken(tok) });
    }
  });

  if (targetItems.length === 0) {
    return displayTokens.map((tok) => ({
      w: tok,
      s: round3(sceneOffset + winStart),
      e: round3(sceneOffset + winStart),
    }));
  }

  const asrItems = [];
  for (const w of rawWords) {
    const wStart = Number(w?.start);
    const wEnd = Number(w?.end);
    if (!Number.isFinite(wStart) || !Number.isFinite(wEnd)) continue;
    // Skip zero/near-zero-duration tail silence hallucinations emitted by ASR
    if (wStart >= winEnd - 0.15 && wEnd - wStart <= 0.005) continue;

    const pieces = String(w?.word || '').match(TOKEN_PATTERN) || [];
    const alignPieces = pieces.filter((piece) => isAlignableToken(piece));
    if (alignPieces.length === 0) continue;

    const totalChars = alignPieces.reduce((acc, p) => acc + p.length, 0) || alignPieces.length;
    const span = Math.max(0, wEnd - wStart);
    let cursorChars = 0;

    for (const piece of alignPieces) {
      const pStart = wStart + (span * cursorChars) / totalChars;
      cursorChars += piece.length;
      const pEnd = wStart + (span * cursorChars) / totalChars;
      asrItems.push({
        norm: normalizeToken(piece),
        start: pStart,
        end: Math.max(pStart, pEnd),
      });
    }
  }

  const N = targetItems.length;
  const M = asrItems.length;
  const dp = Array.from({ length: N + 1 }, () => new Int32Array(M + 1));

  for (let i = N - 1; i >= 0; i -= 1) {
    const tNorm = targetItems[i].norm;
    for (let j = M - 1; j >= 0; j -= 1) {
      if (tNorm === asrItems[j].norm) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const matched = new Array(N).fill(null);
  let i = 0;
  let j = 0;
  let prevI = -1;
  let prevJ = -1;

  while (i < N && j < M) {
    if (targetItems[i].norm === asrItems[j].norm && dp[i][j] === dp[i + 1][j + 1] + 1) {
      const item = asrItems[j];
      const nearPrevOrInside =
        prevJ === -1 || j - prevJ <= i - prevI + 4 || item.start <= winEnd - 0.12;
      if (item.start <= winEnd + 0.05 && nearPrevOrInside) {
        matched[i] = { s: item.start, e: item.end };
        prevI = i;
        prevJ = j;
      }
      i += 1;
      j += 1;
    } else if (dp[i][j + 1] >= dp[i + 1][j]) {
      j += 1;
    } else {
      i += 1;
    }
  }

  const assigned = new Array(N).fill(null);
  let lastAssignedEnd = winStart;

  for (let idx = 0; idx < N; idx += 1) {
    if (!matched[idx]) continue;
    const clampedS = Math.min(winEnd, Math.max(lastAssignedEnd, matched[idx].s));
    const clampedE = Math.min(winEnd, Math.max(clampedS, matched[idx].e));
    assigned[idx] = { s: clampedS, e: clampedE };
    lastAssignedEnd = clampedE;
  }

  let segStart = 0;
  while (segStart < N) {
    if (assigned[segStart]) {
      segStart += 1;
      continue;
    }
    let segEnd = segStart;
    while (segEnd + 1 < N && !assigned[segEnd + 1]) {
      segEnd += 1;
    }
    const leftT = segStart > 0 ? assigned[segStart - 1].e : winStart;
    let nextMatchedIdx = -1;
    for (let k = segEnd + 1; k < N; k += 1) {
      if (assigned[k]) {
        nextMatchedIdx = k;
        break;
      }
    }
    const rawRightT = nextMatchedIdx !== -1 ? assigned[nextMatchedIdx].s : winEnd;
    const rightT = rawRightT < leftT ? leftT : rawRightT;
    const count = segEnd - segStart + 1;

    for (let offset = 0; offset < count; offset += 1) {
      const s = leftT + ((rightT - leftT) * offset) / count;
      const e = leftT + ((rightT - leftT) * (offset + 1)) / count;
      assigned[segStart + offset] = { s, e };
    }
    segStart = segEnd + 1;
  }

  const tokenTimings = new Array(displayTokens.length);
  targetItems.forEach((item, targetIdx) => {
    tokenTimings[item.dispIdx] = assigned[targetIdx];
  });

  let prevEnd = winStart;
  return displayTokens.map((tok, dispIdx) => {
    const t = tokenTimings[dispIdx];
    if (t) {
      prevEnd = t.e;
      return {
        w: tok,
        s: round3(sceneOffset + t.s),
        e: round3(sceneOffset + t.e),
      };
    }
    return {
      w: tok,
      s: round3(sceneOffset + prevEnd),
      e: round3(sceneOffset + prevEnd),
    };
  });
}

/**
 * Build an episode-wide transcript timeline from parsed script scenes and TTS outputs.
 *
 * @param {object} params
 * @param {string} params.slug
 * @param {Array} params.scenes - Parsed from script.md via parsePodcastScript()
 * @param {Array} params.sceneFiles - [{ sid, durationSec, meta: [{text, start, end}], words?: [{word, start, end}] }]
 * @param {number} [params.introPad=2.5]
 * @param {number} [params.sceneGap=1.2]
 * @param {number} [params.outroPad=4.0]
 * @param {number} [params.introSloganDurationSec=0]
 * @param {number} [params.outroSloganDurationSec=0]
 * @param {number} [params.sloganGap=0.8]
 */
export function buildEpisodeTranscript({
  slug,
  scenes,
  sceneFiles,
  introPad = 2.5,
  sceneGap = 1.2,
  outroPad = 4.0,
  introSloganDurationSec = 0,
  outroSloganDurationSec = 0,
  sloganGap = 0.8,
}) {
  const fileMap = new Map(sceneFiles.map((item) => [item.sid, item]));
  const chapters = [];
  const introSloganDur = Math.max(0, Number(introSloganDurationSec) || 0);
  const outroSloganDur = Math.max(0, Number(outroSloganDurationSec) || 0);
  const gapSlogan = Math.max(0, Number(sloganGap) || 0);
  const introOffsetSec = round3(introPad + (introSloganDur > 0 ? introSloganDur + gapSlogan : 0));
  let cursor = introOffsetSec;
  let totalSentences = 0;
  let totalWords = 0;

  for (let sIdx = 0; sIdx < scenes.length; sIdx += 1) {
    const scene = scenes[sIdx];
    const fileData = fileMap.get(scene.sid);
    if (!fileData) {
      throw new Error(`缺少分场音频数据：${scene.sid}`);
    }

    const sceneOffset = cursor;
    const meta = Array.isArray(fileData.meta) ? fileData.meta : [];
    const words = Array.isArray(fileData.words) ? fileData.words : [];

    // Group sentences back into the original paragraphs from script.md
    let metaCursor = 0;
    const paragraphs = [];

    for (let pIdx = 0; pIdx < scene.paragraphs.length; pIdx += 1) {
      const para = scene.paragraphs[pIdx];
      const paraId = `${scene.sid}-P${String(pIdx + 1).padStart(2, '0')}`;
      const sentItems = [];

      for (let i = 0; i < para.sentences.length; i += 1) {
        const expectedText = para.sentences[i];
        const m = meta[metaCursor] || {
          text: expectedText,
          start: metaCursor > 0 && meta[metaCursor - 1] ? meta[metaCursor - 1].end : 0,
          end: metaCursor > 0 && meta[metaCursor - 1] ? meta[metaCursor - 1].end + 0.5 : fileData.durationSec,
        };
        metaCursor += 1;

        const sentenceText = m.text || expectedText;
        const absStart = round3(sceneOffset + m.start);
        const absEnd = round3(sceneOffset + m.end);

        // Attach word tokens whose midpoint falls within this sentence window, aligned back to script text
        const rawSentenceWords = words.filter((w) => {
          const mid = (w.start + w.end) / 2;
          return mid >= m.start - 0.15 && mid <= m.end + 0.15;
        });
        const sentenceWords = alignWordsToSentenceText(sentenceText, rawSentenceWords, {
          start: m.start,
          end: m.end,
          sceneOffset,
        });

        totalSentences += 1;
        totalWords += sentenceWords.length;

        const entry = {
          id: `${paraId}-${String(i + 1).padStart(2, '0')}`,
          text: sentenceText,
          start: absStart,
          end: absEnd,
        };
        if (sentenceWords.length > 0) {
          entry.words = sentenceWords;
        }
        sentItems.push(entry);
      }

      paragraphs.push({
        id: paraId,
        sentences: sentItems,
      });
    }

    // Preserve any trailing meta entries if script had slightly fewer split sentences
    if (metaCursor < meta.length) {
      const lastPara = paragraphs[paragraphs.length - 1];
      if (lastPara) {
        while (metaCursor < meta.length) {
          const m = meta[metaCursor];
          const absStart = round3(sceneOffset + m.start);
          const absEnd = round3(sceneOffset + m.end);
          const rawSentenceWords = words.filter((w) => {
            const mid = (w.start + w.end) / 2;
            return mid >= m.start - 0.15 && mid <= m.end + 0.15;
          });
          const sentenceWords = alignWordsToSentenceText(m.text, rawSentenceWords, {
            start: m.start,
            end: m.end,
            sceneOffset,
          });
          totalSentences += 1;
          totalWords += sentenceWords.length;
          const entry = {
            id: `${lastPara.id}-${String(lastPara.sentences.length + 1).padStart(2, '0')}`,
            text: m.text,
            start: absStart,
            end: absEnd,
          };
          if (sentenceWords.length > 0) {
            entry.words = sentenceWords;
          }
          lastPara.sentences.push(entry);
          metaCursor += 1;
        }
      }
    }

    const chapterStart = round3(sceneOffset);
    const chapterEnd = round3(sceneOffset + fileData.durationSec);
    chapters.push({
      id: scene.sid,
      title: scene.title,
      start: chapterStart,
      end: chapterEnd,
      paragraphs,
    });

    cursor += fileData.durationSec;
    if (sIdx < scenes.length - 1) {
      cursor += sceneGap;
    }
  }

  const totalDurationSec = round3(cursor + (outroSloganDur > 0 ? gapSlogan + outroSloganDur : 0) + outroPad);
  return {
    transcript: {
      slug,
      durationSec: totalDurationSec,
      chapters,
    },
    chaptersCount: chapters.length,
    sentenceCount: totalSentences,
    wordCount: totalWords,
    introOffsetSec,
    totalDurationSec,
  };
}
