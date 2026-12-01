/**
 * JS mirror of being-tts/scripts/lib/common.py scene & sentence splitting rules.
 * Ensures sentence segmentation matches clone.py 1:1.
 */

const SENT_END = /(?<=[。！？…])[」』”’）)]*/g;
const SCENE_HEADING = /^##\s+S(\d+[A-Z]?)\s+(.*)$/;

/**
 * Format scene id as 2-digit zero-padded string while keeping trailing letter suffix.
 * Examples: "1" -> "01", "07E" -> "07E", "7E" -> "07E".
 */
export function formatSid(sid) {
  const m = String(sid).match(/^(\d+)([A-Z]?)$/);
  if (!m) {
    throw new Error(`无法解析的 sid: ${sid}`);
  }
  return `${String(Number(m[1])).padStart(2, '0')}${m[2]}`;
}

/**
 * Split a paragraph into sentences, keeping ending punctuation and merging <= 3 char fragments.
 */
export function splitSentences(paragraph) {
  const rawParts = [];
  let lastIndex = 0;
  SENT_END.lastIndex = 0;

  let match;
  while ((match = SENT_END.exec(paragraph)) !== null) {
    const endIdx = match.index + match[0].length;
    const chunk = paragraph.slice(lastIndex, endIdx).trim();
    if (chunk) rawParts.push(chunk);
    lastIndex = endIdx;
    if (match[0].length === 0) SENT_END.lastIndex += 1;
  }
  const tail = paragraph.slice(lastIndex).trim();
  if (tail) rawParts.push(tail);

  const merged = [];
  for (const part of rawParts) {
    if (merged.length > 0 && part.length <= 3) {
      merged[merged.length - 1] += part;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

function cleanInlineMarkdown(line) {
  return line
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

/**
 * Convert plain article / markdown without manual `## S01` scenes into continuous
 * being-tts compatible script chunks (<= maxChunkChars per internal scene at sentence boundaries).
 */
export function buildContinuousScript(markdown, { maxChunkChars = 500 } = {}) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let inCode = false;
  let codeLines = [];

  for (const raw of lines) {
    const trimmed = raw.trim();

    if (trimmed.startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        blocks.push({
          type: 'note',
          text: `> [需听觉化改写：原代码片段 ${codeLines.length} 行，请口语化概括其机制]`,
        });
      }
      continue;
    }
    if (inCode) {
      codeLines.push(trimmed);
      continue;
    }

    // 跳过一级标题或纯分隔线
    if (/^#\s+/.test(trimmed) || /^---+$/.test(trimmed)) {
      continue;
    }

    // 二级及以下小标题直接顺滑转为普通口播段落
    const headingMatch = trimmed.match(/^##+\s+(.*)$/);
    if (headingMatch) {
      const cleaned = cleanInlineMarkdown(headingMatch[1]);
      if (cleaned) {
        blocks.push({ type: 'text', text: cleaned });
      }
      continue;
    }

    if (!trimmed) {
      continue;
    }

    if (/^!\[.*?\]\(.*?\)/.test(trimmed)) {
      blocks.push({
        type: 'note',
        text: `> [需听觉化改写：原配图 ${trimmed}，请用一句口语补充或直接略过]`,
      });
      continue;
    }

    if (/^\|.*\|$/.test(trimmed)) {
      blocks.push({
        type: 'note',
        text: `> [需听觉化改写：原表格行 ${trimmed}]`,
      });
      continue;
    }

    if (trimmed.startsWith('>')) {
      const cleaned = cleanInlineMarkdown(trimmed.replace(/^>\s*/, ''));
      if (cleaned) blocks.push({ type: 'text', text: cleaned });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const itemText = cleanInlineMarkdown(trimmed.replace(/^([-*]|\d+\.)\s+/, ''));
      if (itemText) blocks.push({ type: 'text', text: itemText });
      continue;
    }

    const cleaned = cleanInlineMarkdown(trimmed);
    if (cleaned) blocks.push({ type: 'text', text: cleaned });
  }

  // 按句末边界与安全字数上限（默认 500 字）透明拆分为内部合成块
  const chunks = [];
  let currentEntries = [];
  let currentChars = 0;

  const pushChunk = () => {
    if (currentEntries.length > 0) {
      chunks.push(currentEntries);
      currentEntries = [];
      currentChars = 0;
    }
  };

  for (const block of blocks) {
    if (block.type === 'note') {
      currentEntries.push(block.text);
      continue;
    }

    const sentences = splitSentences(block.text);
    if (sentences.length === 0) continue;

    // 整段放得下时优先保留完整自然段
    if (block.text.length <= maxChunkChars) {
      if (currentChars > 0 && currentChars + block.text.length > maxChunkChars) {
        pushChunk();
      }
      currentEntries.push(block.text);
      currentChars += block.text.length;
      continue;
    }

    // 超长段落按句末边界无痛切入相邻块，绝不断句、不丢句
    let sentenceGroup = [];
    let groupChars = 0;
    for (const sent of sentences) {
      if (groupChars > 0 && currentChars + groupChars + sent.length > maxChunkChars) {
        if (sentenceGroup.length > 0) {
          currentEntries.push(sentenceGroup.join(''));
          currentChars += groupChars;
          sentenceGroup = [];
          groupChars = 0;
        }
        pushChunk();
      } else if (groupChars === 0 && currentChars > 0 && currentChars + sent.length > maxChunkChars) {
        pushChunk();
      }

      sentenceGroup.push(sent);
      groupChars += sent.length;
    }
    if (sentenceGroup.length > 0) {
      currentEntries.push(sentenceGroup.join(''));
      currentChars += groupChars;
    }
  }
  pushChunk();

  const out = [];
  chunks.forEach((entries, idx) => {
    const sid = `S${String(idx + 1).padStart(2, '0')}`;
    out.push(`## ${sid} 正文`);
    out.push('');
    out.push(entries.join('\n\n'));
    out.push('');
    out.push('---');
    out.push('');
  });

  return out.join('\n');
}

/**
 * Parse a podcast script.md into scenes, preserving paragraphs and sentences.
 * Mirrors being-tts parse_scenes(): stops at `## 相对`, closes scene on `---`,
 * ignores `>` quote lines and blank lines.
 */
export function parsePodcastScript(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const scenes = [];
  let current = null;

  const closeScene = () => {
    if (current && current.paragraphs.length > 0) {
      scenes.push(current);
    }
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.startsWith('## 相对')) {
      break;
    }
    const headingMatch = line.match(SCENE_HEADING);
    if (headingMatch) {
      if (current) {
        closeScene();
      }
      const rawSid = headingMatch[1];
      current = {
        rawSid,
        sid: `S${formatSid(rawSid)}`,
        title: headingMatch[2].trim(),
        paragraphs: [],
      };
      continue;
    }

    if (!current) continue;

    const trimmed = line.trim();
    if (trimmed === '---') {
      closeScene();
      continue;
    }
    if (!trimmed || trimmed.startsWith('>')) {
      continue;
    }
    current.paragraphs.push({
      text: trimmed,
      sentences: splitSentences(trimmed),
    });
  }

  if (current) {
    closeScene();
  }

  return scenes;
}

/**
 * Restore the original spacing without changing the sentences used by the audio timeline.
 * Unmatched text keeps the default paragraph spacing.
 */
export function applyTranscriptParagraphSpacing(transcript, sourceMarkdown) {
  let inCode = false;
  const sourceLines = sourceMarkdown.split(/\r?\n/).map((rawLine) => {
    const line = rawLine.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      return '';
    }
    if (inCode || /^#\s|^---+$|^!\[|^\|.*\|$/.test(line)) return '';
    return cleanInlineMarkdown(line.replace(/^(?:>\s*|##+\s+|[-*]\s+|\d+\.\s+)/, ''))
      .replace(/\s+/g, '');
  });

  let sourceIndex = 0;
  let sourceOffset = 0;
  let previousLine = -2;
  for (const chapter of transcript.chapters) {
    for (const paragraph of chapter.paragraphs) {
      const text = paragraph.sentences.map((sentence) => sentence.text).join('').replace(/\s+/g, '');
      const lineIndex = sourceLines.findIndex((line, index) =>
        index >= sourceIndex && Boolean(text) &&
        line.startsWith(text, index === sourceIndex ? sourceOffset : 0)
      );
      if (lineIndex < 0) {
        previousLine = -2;
        continue;
      }
      if (lineIndex - previousLine <= 1) paragraph.continuesPrevious = true;

      sourceOffset = (lineIndex === sourceIndex ? sourceOffset : 0) + text.length;
      sourceIndex = lineIndex;
      if (sourceOffset === sourceLines[lineIndex].length) {
        sourceIndex += 1;
        sourceOffset = 0;
      }
      previousLine = lineIndex;
    }
  }
}

/**
 * Inspect script.md for TTS hazards (code blocks, markdown tables, URLs, long sentences).
 */
export function lintScriptForTTS(markdown) {
  const issues = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let inFence = false;
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      issues.push({ level: 'error', line: idx + 1, message: '存在代码块围栏 ```，TTS 无法自然朗读' });
      return;
    }
    if (inFence) return;
    if (/^\|.*\|$/.test(trimmed)) {
      issues.push({ level: 'error', line: idx + 1, message: '存在 Markdown 表格，需改写为口语陈述' });
    }
    if (/!\[.*?\]\(.*?\)/.test(trimmed)) {
      issues.push({ level: 'error', line: idx + 1, message: '存在图片语法 ![...]，需改为听觉化描述或移入 > 引用' });
    }
    if (/https?:\/\/\S+/.test(trimmed) && !trimmed.startsWith('>')) {
      issues.push({ level: 'warn', line: idx + 1, message: '正文包含 URL 链接，朗读体验较差' });
    }
    if (/\*\*[^*]+\*\*/.test(trimmed) || /`[^`]+`/.test(trimmed)) {
      issues.push({ level: 'warn', line: idx + 1, message: '包含 Markdown 行内格式符（** 或 `），建议清理为纯文本' });
    }
  });

  const scenes = parsePodcastScript(markdown);
  if (scenes.length === 0) {
    issues.push({ level: 'error', line: 1, message: '未解析到任何内部口播分块' });
  }

  let totalSentences = 0;
  let totalChars = 0;
  for (const scene of scenes) {
    for (const para of scene.paragraphs) {
      for (const sent of para.sentences) {
        totalSentences += 1;
        totalChars += sent.length;
        if (sent.length > 85) {
          issues.push({
            level: 'warn',
            line: 0,
            message: `${scene.sid} 存在超长句（${sent.length} 字）：「${sent.slice(0, 24)}...」`,
          });
        }
      }
    }
  }

  return {
    scenesCount: scenes.length,
    sentencesCount: totalSentences,
    totalChars,
    estimatedSpeechSec: Math.round((totalChars / 5.5) * 10) / 10,
    issues,
  };
}
