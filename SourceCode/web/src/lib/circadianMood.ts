export type CircadianPhase = 'midnight' | 'dawn' | 'day' | 'twilight' | 'late-evening';

export interface CircadianMood {
  phase: CircadianPhase;
  label: string;
  whispers: readonly string[];
  /** 极克制暗房边缘时辰微色温（零干扰正文与油画原色） */
  edgeTintRgba: string | null;
}

const BASE_DARKROOM_WHISPERS: readonly string[] = [
  '左手搭结构，右手留一点颜色与声音。',
  '此刻没有待办事项，先在这里听一会儿。',
  '把没写进架构图的念头，留给夜里的声音。',
  '退半步看世界，有时比往前冲更清楚。',
  '每一篇小世界，都藏着一首同频的歌。',
];

const CIRCADIAN_WHISPERS: Record<CircadianPhase, readonly string[]> = {
  midnight: [
    '凌晨的暗房最安静，架构图先收起来，听一会儿吧。',
    '还没睡的话，把这一小段留给夜里的声音与颜色。',
  ],
  dawn: [
    '早安，趁今天还没开始加速，先听一小段慢节奏。',
    '清晨的光斜进画室时，颜料和念头都还没干。',
  ],
  day: [],
  twilight: [
    '天黑下来以后，没写进文档的念头才会慢慢浮出水面。',
  ],
  'late-evening': [
    '忙完这一程，退半步，给自己留一点颜色和声音。',
  ],
};

const CIRCADIAN_LABELS: Record<CircadianPhase, string> = {
  midnight: '深夜暗房',
  dawn: '清晨微光',
  day: '静昼画室',
  twilight: '暮色时分',
  'late-evening': '夜深落笔',
};

const CIRCADIAN_EDGE_TINTS: Record<CircadianPhase, string | null> = {
  midnight: 'rgba(218, 178, 118, 0.055)',
  dawn: 'rgba(232, 198, 152, 0.048)',
  day: null,
  twilight: 'rgba(212, 162, 114, 0.042)',
  'late-evening': 'rgba(214, 176, 122, 0.048)',
};

export function classifyCircadianPhase(hourFloat: number): CircadianPhase {
  const h = ((hourFloat % 24) + 24) % 24;
  if (h >= 0 && h < 5) return 'midnight';
  if (h >= 5 && h < 8.5) return 'dawn';
  if (h >= 8.5 && h < 18) return 'day';
  if (h >= 18 && h < 22) return 'twilight';
  return 'late-evening';
}

/**
 * 依据访客本地时间返回暗房时辰氛围与白墨艺术字私语队列：
 * - 凌晨（00:00--04:59）与清早（05:00--08:29）会将时辰限定私语排在首位，带来克制的陪伴感；
 * - 其余时段保持既有暗房私语序列，不添加任何喧宾夺主的徽章或弹窗。
 */
export function getCircadianMood(now: Date = new Date()): CircadianMood {
  const hourFloat = now.getHours() + now.getMinutes() / 60;
  const phase = classifyCircadianPhase(hourFloat);
  const seasonal = CIRCADIAN_WHISPERS[phase];
  return {
    phase,
    label: CIRCADIAN_LABELS[phase],
    whispers: [...seasonal, ...BASE_DARKROOM_WHISPERS],
    edgeTintRgba: CIRCADIAN_EDGE_TINTS[phase],
  };
}
