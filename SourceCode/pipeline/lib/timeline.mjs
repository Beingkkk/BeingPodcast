const round3 = (n) => Math.round(n * 1000) / 1000;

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

        const absStart = round3(sceneOffset + m.start);
        const absEnd = round3(sceneOffset + m.end);

        // Attach word tokens whose midpoint falls within this sentence window
        const sentenceWords = words
          .filter((w) => {
            const mid = (w.start + w.end) / 2;
            return mid >= m.start - 0.15 && mid <= m.end + 0.15;
          })
          .map((w) => ({
            w: w.word,
            s: round3(sceneOffset + w.start),
            e: round3(sceneOffset + w.end),
          }));

        totalSentences += 1;
        totalWords += sentenceWords.length;

        const entry = {
          id: `${paraId}-${String(i + 1).padStart(2, '0')}`,
          text: m.text || expectedText,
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
          totalSentences += 1;
          lastPara.sentences.push({
            id: `${lastPara.id}-${String(lastPara.sentences.length + 1).padStart(2, '0')}`,
            text: m.text,
            start: absStart,
            end: absEnd,
          });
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
