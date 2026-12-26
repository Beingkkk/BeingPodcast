export interface PoeticLyricCue {
  id: number;
  startSec: number;
  endSec: number;
  /** First visual phrase (poetic line 1, comma stripped for monograph cleanliness) */
  line1: string;
  /** Optional second visual phrase (enters gently with musical cadence) */
  line2?: string;
  /** Relative split ratio (0..1) when line2 begins developing */
  splitRatio?: number;
  section: "verse" | "pre" | "chorus" | "bridge" | "outro";
  emphasis?: boolean;
}

export const EP01_LYRIC_CUES: readonly PoeticLyricCue[] = [
  // Verse 1
  { id: 0, startSec: 13.26, endSec: 18.3, line1: "刚量好的刻度", line2: "一抬头又往后退", splitRatio: 0.36, section: "verse" },
  { id: 1, startSec: 18.3, endSec: 23.86, line1: "脚下的地一直在动", line2: "人很难假装稳妥", splitRatio: 0.42, section: "verse" },
  { id: 2, startSec: 25.28, endSec: 28.84, line1: "我顺手借着快赶路", line2: "影子却落在后头", splitRatio: 0.45, section: "verse" },
  { id: 3, startSec: 28.84, endSec: 32.82, line1: "怕还没来得及站稳", line2: "连脚印都被抹掉", splitRatio: 0.46, section: "verse" },

  // Pre-Chorus 1
  { id: 4, startSec: 33.7, endSec: 39.04, line1: "我早把最坏的那一页", line2: "翻来覆去读过几遍", splitRatio: 0.45, section: "pre" },
  { id: 5, startSec: 39.04, endSec: 45.32, line1: "那些轻飘飘的宽慰", line2: "听过就放在一旁", splitRatio: 0.44, section: "pre" },
  { id: 6, startSec: 45.32, endSec: 51.58, line1: "远处的刻度还在变", line2: "我先把眼前这一行写完", splitRatio: 0.43, section: "pre", emphasis: true },

  // Chorus 1
  { id: 7, startSec: 52.3, endSec: 56.9, line1: "我能确认的地方很小", line2: "只够脚尖稳稳站住", splitRatio: 0.44, section: "chorus", emphasis: true },
  { id: 8, startSec: 56.9, endSec: 64.14, line1: "不拿它赌一个明天", line2: "也不和黑夜争胜负", splitRatio: 0.44, section: "chorus" },
  { id: 9, startSec: 64.14, endSec: 70.08, line1: "心里的问号还在打转", line2: "但我先不把自己关在门外", splitRatio: 0.43, section: "chorus" },
  { id: 10, startSec: 70.08, endSec: 77.68, line1: "趁手边这件事还有温度", line2: "先往前走这一步", splitRatio: 0.48, section: "chorus", emphasis: true },

  // Verse 2
  { id: 11, startSec: 89.4, endSec: 93.6, line1: "从前亲手留下的印记", line2: "不会因为变快就作废", splitRatio: 0.46, section: "verse" },
  { id: 12, startSec: 93.6, endSec: 97.12, line1: "只是它不再替我", line2: "担保下一程的安稳", splitRatio: 0.42, section: "verse" },
  { id: 13, startSec: 97.12, endSec: 102.54, line1: "时代的尺度太大", line2: "放不进每天醒来的早晨", splitRatio: 0.40, section: "verse" },
  { id: 14, startSec: 102.54, endSec: 109.1, line1: "我算不清那么远", line2: "只接得住眼前的分量", splitRatio: 0.42, section: "verse" },

  // Pre-Chorus 2
  { id: 15, startSec: 109.1, endSec: 112.4, line1: "越想看清远方", line2: "越被鞋带缠在原地", splitRatio: 0.44, section: "pre" },
  { id: 16, startSec: 112.4, endSec: 115.98, line1: "明知可能只是过客", line2: "还是想亲手试一下", splitRatio: 0.46, section: "pre" },

  // Chorus 2
  { id: 17, startSec: 115.98, endSec: 120.92, line1: "我能确认的地方很小", line2: "只够脚尖稳稳站住", splitRatio: 0.44, section: "chorus", emphasis: true },
  { id: 18, startSec: 120.92, endSec: 128.1, line1: "不拿它赌一个明天", line2: "也不和黑夜争胜负", splitRatio: 0.44, section: "chorus" },
  { id: 19, startSec: 128.1, endSec: 134.0, line1: "心里的问号还在打转", line2: "但我先不把自己关在门外", splitRatio: 0.43, section: "chorus" },
  { id: 20, startSec: 134.0, endSec: 141.0, line1: "趁手边这件事还有温度", line2: "先往前走这一步", splitRatio: 0.48, section: "chorus", emphasis: true },

  // Bridge (Act IV: 暗房门缝)
  { id: 21, startSec: 141.5, endSec: 147.58, line1: "天还没有全亮", line2: "雾还低低贴在路旁", splitRatio: 0.36, section: "bridge" },
  { id: 22, startSec: 147.58, endSec: 153.42, line1: "我不再急着", line2: "给此刻找一个宏大的理由", splitRatio: 0.32, section: "bridge" },
  { id: 23, startSec: 153.42, endSec: 159.28, line1: "既然雾还没散", line2: "就留一道没关死的门缝", splitRatio: 0.38, section: "bridge", emphasis: true },
  { id: 24, startSec: 159.28, endSec: 166.42, line1: "算是我悄悄偏心的", line2: "那一点乐观", splitRatio: 0.44, section: "bridge", emphasis: true },

  // Final Chorus (Act V: 宽幅站定)
  { id: 25, startSec: 167.06, endSec: 172.16, line1: "我能确认的地方很小", line2: "只够脚尖稳稳站住", splitRatio: 0.44, section: "chorus", emphasis: true },
  { id: 26, startSec: 172.16, endSec: 179.74, line1: "不拿它赌一个明天", line2: "也不和黑夜争胜负", splitRatio: 0.44, section: "chorus" },
  { id: 27, startSec: 179.74, endSec: 185.38, line1: "心里的问号还在打转", line2: "但我先不把自己关在门外", splitRatio: 0.43, section: "chorus" },
  { id: 28, startSec: 185.38, endSec: 192.86, line1: "趁手边这件事还有温度", line2: "先往前走这一步", splitRatio: 0.48, section: "chorus", emphasis: true },

  // Outro
  { id: 29, startSec: 192.86, endSec: 196.12, line1: "不急着回答以后", section: "outro" },
  { id: 30, startSec: 196.12, endSec: 199.28, line1: "先看脚下", line2: "先走这一步", splitRatio: 0.44, section: "outro" },
  { id: 31, startSec: 199.28, endSec: 207.2, line1: "此刻，我确实站在这里", section: "outro", emphasis: true },
];

export const EP01_ACT_BOUNDARIES = {
  /** Act I -> II smooth optical reshape (sec) */
  t12Start: 11.4,
  t12End: 13.8,
  /** Act II -> III smooth optical reshape (sec) */
  t23Start: 50.6,
  t23End: 53.2,
  /** Act III -> IV smooth optical reshape into doorway slit (sec) */
  t34Start: 139.6,
  t34End: 142.4,
  /** Act IV -> V smooth optical reshape into cinemascope band (sec) */
  t45Start: 165.4,
  t45End: 168.4,
  /** Outro colophon fade-in & window closing */
  outroDimStart: 205.5,
  outroCloseEnd: 214.0,
  colophonInStart: 207.5,
  fadeOutStart: 216.2,
  fadeOutEnd: 219.8,
} as const;
