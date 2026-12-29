import React from "react";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function seg(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  const t = clamp01((p - start) / (end - start));
  return 1 - Math.pow(1 - t, 3);
}

const EN_STROKES = [
  { d: "M 21 19 C 18.5 32, 16 46, 14 57", w: 3.25, u: 4.62, s: 0.0, e: 0.14 },
  { d: "M 16 26 C 24 14, 42 13, 44 22.5 C 45 30.5, 33 35.5, 24 37.5 C 36 37, 48 41.5, 46 50.5 C 44 58.5, 32 60.5, 24 56", w: 3.25, u: 4.62, s: 0.06, e: 0.28 },
  { d: "M 52 48.5 C 60 46.5, 67 42.5, 65.5 38.5 C 64 35.5, 58 38, 56.5 44 C 55 51.5, 61.5 55.5, 68.5 53.5 C 74.5 51.8, 78.5 46.5, 81 41.5 C 79.8 47.5, 80 53.5, 85.5 53.8 C 90.5 54, 94.5 47.2, 97.5 41.8 C 96.5 47.2, 95.8 51.8, 96.5 53 C 99.8 46.8, 105.5 41.5, 110.8 42.5 C 115 43.4, 113 51.8, 118.8 53 C 123.8 54, 129.5 49, 133.5 43.8", w: 3.25, u: 4.62, s: 0.18, e: 0.44 },
  { d: "M 83 31.8 C 83.6 31.6, 84.1 31.6, 84.5 31.8", w: 3.83, u: 5.45, s: 0.30, e: 0.36 },
  { d: "M 145 42.5 C 141 38.5, 134 40.5, 132 46.5 C 130.2 51.8, 134 55, 139 52.8 C 143.8 50.5, 146.8 45, 148 41.5 C 145 51.8, 141 63.5, 135 69.5 C 130.2 74, 125 72, 127 66.8 C 129.8 59.8, 143.5 54.8, 160 51.5", w: 3.25, u: 4.62, s: 0.34, e: 0.56 },
];

const ZH_STROKES = [
  // 的
  { d: "M 176.8 41.2 C 175.6 43.8, 174.1 45.9, 172.8 47.6", w: 2.34, u: 3.23, s: 0.46, e: 0.54 },
  { d: "M 171.8 48.2 C 171.2 53.6, 170.7 59.6, 170.8 64.8", w: 2.4, u: 3.32, s: 0.49, e: 0.58 },
  { d: "M 172.0 48.4 C 175.4 47.6, 178.6 47.2, 180.8 47.7 C 181.3 51.8, 180.6 58.6, 179.7 63.8", w: 2.4, u: 3.32, s: 0.52, e: 0.62 },
  { d: "M 172.3 55.6 C 175.0 55.0, 177.8 54.7, 179.8 54.7", w: 2.21, u: 3.05, s: 0.55, e: 0.63 },
  { d: "M 171.2 63.9 C 174.5 63.2, 177.8 62.5, 180.5 62.1", w: 2.34, u: 3.23, s: 0.57, e: 0.65 },
  { d: "M 189.4 40.2 C 187.9 44.8, 186.0 49.4, 183.9 52.9", w: 2.4, u: 3.32, s: 0.58, e: 0.66 },
  { d: "M 187.4 47.1 C 191.5 46.1, 195.8 45.5, 197.9 46.6 C 199.3 47.4, 198.5 56.5, 196.4 64.3 C 195.0 69.4, 192.2 71.2, 188.5 68.3", w: 2.47, u: 3.41, s: 0.60, e: 0.70 },
  { d: "M 188.5 55.0 C 190.1 56.5, 191.4 58.0, 192.4 59.4", w: 2.47, u: 3.41, s: 0.64, e: 0.71 },
  // 世
  { d: "M 205.4 54.4 C 214.6 53.0, 225.8 51.7, 237.2 51.2", w: 2.54, u: 3.5, s: 0.65, e: 0.75 },
  { d: "M 221.3 41.0 C 220.8 47.1, 220.2 53.8, 219.8 59.7", w: 2.54, u: 3.5, s: 0.68, e: 0.76 },
  { d: "M 229.8 43.0 C 229.3 48.7, 228.7 54.4, 228.0 59.5", w: 2.47, u: 3.41, s: 0.70, e: 0.78 },
  { d: "M 220.0 59.7 C 222.8 59.3, 225.8 59.0, 228.5 58.8", w: 2.34, u: 3.23, s: 0.72, e: 0.79 },
  { d: "M 212.2 45.0 C 211.6 52.5, 210.9 61.3, 211.2 66.8 C 211.4 69.2, 213.4 69.9, 217.6 69.5 C 223.2 68.9, 229.6 68.3, 235.6 68.5", w: 2.54, u: 3.5, s: 0.73, e: 0.83 },
  // 界
  { d: "M 248.6 43.0 C 249.2 47.3, 249.8 51.6, 250.4 55.2", w: 2.4, u: 3.32, s: 0.76, e: 0.84 },
  { d: "M 248.8 43.2 C 254.8 42.2, 263.6 41.6, 269.8 42.1 C 270.6 42.2, 269.6 49.2, 267.9 54.7", w: 2.47, u: 3.41, s: 0.78, e: 0.87 },
  { d: "M 259.3 42.6 C 259.1 46.8, 258.8 50.6, 258.7 54.2", w: 2.27, u: 3.14, s: 0.80, e: 0.88 },
  { d: "M 250.2 48.9 C 255.8 48.3, 262.4 47.9, 268.3 47.9", w: 2.27, u: 3.14, s: 0.82, e: 0.89 },
  { d: "M 250.6 54.8 C 256.2 54.3, 262.5 53.9, 268.0 53.8", w: 2.34, u: 3.23, s: 0.83, e: 0.90 },
  { d: "M 256.5 55.2 C 252.8 59.9, 247.8 64.4, 242.4 67.5", w: 2.54, u: 3.5, s: 0.85, e: 0.93 },
  { d: "M 261.2 55.0 C 265.4 59.5, 271.2 63.6, 277.6 66.5", w: 2.54, u: 3.5, s: 0.86, e: 0.94 },
  { d: "M 254.5 62.6 C 254.0 67.3, 252.5 72.0, 249.6 75.5", w: 2.4, u: 3.32, s: 0.88, e: 0.96 },
  { d: "M 264.0 61.9 C 263.8 66.9, 263.7 72.1, 263.6 76.6", w: 2.54, u: 3.5, s: 0.90, e: 0.98 },
];

/**
 * 新版 podcast.being.net.ai 原生矢量手写字标「Being 的世界」
 * 1:1 提取自官网 [data-testid="being-world-wordmark"]（viewBox="0 0 288 92"）
 */
export const V8Wordmark: React.FC<{
  width?: number;
  idPrefix?: string;
  opacity?: number;
  revealProgress?: number;
  style?: React.CSSProperties;
}> = ({ width = 340, idPrefix = "v8wm", opacity = 1, revealProgress = 1, style }) => {
  const height = (width * 92) / 288;
  const p = clamp01(revealProgress);
  const knifeP = seg(p, 0.42, 1.0);

  return (
    <svg
      viewBox="0 0 288 92"
      width={width}
      height={height}
      fill="none"
      style={{
        display: "block",
        overflow: "visible",
        opacity,
        filter:
          "drop-shadow(0 3px 22px rgba(4, 7, 14, 0.82)) drop-shadow(0 0 18px rgba(105, 131, 141, 0.24))",
        ...style,
      }}
    >
      <defs>
        <linearGradient id={`${idPrefix}-en`} x1="0%" y1="0%" x2="100%" y2="18%">
          <stop offset="0%" stopColor="#FAF7F0" />
          <stop offset="68%" stopColor="#F5F0E4" />
          <stop offset="100%" stopColor="#ECE3CE" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-zh`} x1="0%" y1="0%" x2="100%" y2="12%">
          <stop offset="0%" stopColor="#F3EDE0" />
          <stop offset="72%" stopColor="#EDE6D7" />
          <stop offset="100%" stopColor="#E6D9BE" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-knife`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(105, 131, 141, 0)" />
          <stop offset="16%" stopColor="rgba(105, 131, 141, 0.85)" />
          <stop offset="56%" stopColor="rgba(212, 175, 106, 0.88)" />
          <stop offset="88%" stopColor="rgba(162, 146, 123, 0.52)" />
          <stop offset="100%" stopColor="rgba(162, 146, 123, 0)" />
        </linearGradient>
        <clipPath id={`${idPrefix}-knife-clip`}>
          <rect x="100" y="75" width={190 * knifeP} height="16" />
        </clipPath>
      </defs>

      {knifeP > 0.005 && (
        <g opacity={0.88 * Math.min(1, knifeP * 2)} clipPath={`url(#${idPrefix}-knife-clip)`}>
          <path
            d="M 104 83.2 C 148 80.4, 204 81.2, 248 82.8 C 266 83.4, 276 82.2, 285 83.0 C 264 85.2, 212 86.0, 158 84.8 C 132 84.2, 116 84.8, 104 83.2 Z"
            fill={`url(#${idPrefix}-knife)`}
          />
          <path
            d="M 128 80.3 C 176 78.8, 228 79.8, 270 81.2"
            fill="none"
            stroke="rgba(248, 244, 234, 0.28)"
            strokeWidth="0.75"
            strokeLinecap="round"
          />
        </g>
      )}

      <g stroke="rgba(105, 131, 141, 0.34)" strokeLinecap="round" strokeLinejoin="round" opacity="0.48">
        <g transform="translate(0, -5)">
          {EN_STROKES.map((st, idx) => {
            const sp = seg(p, st.s, st.e);
            if (sp <= 0.002) return null;
            return (
              <path
                key={`eu-${idx}`}
                d={st.d}
                strokeWidth={st.u}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - sp}
              />
            );
          })}
        </g>
        {ZH_STROKES.map((st, idx) => {
          const sp = seg(p, st.s, st.e);
          if (sp <= 0.002) return null;
          return (
            <path
              key={`zu-${idx}`}
              d={st.d}
              strokeWidth={st.u}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - sp}
            />
          );
        })}
      </g>

      <g transform="translate(0, -5)" strokeLinecap="round" strokeLinejoin="round">
        {EN_STROKES.map((st, idx) => {
          const sp = seg(p, st.s, st.e);
          if (sp <= 0.002) return null;
          return (
            <path
              key={`e-${idx}`}
              d={st.d}
              stroke={`url(#${idPrefix}-en)`}
              strokeWidth={st.w}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - sp}
            />
          );
        })}
      </g>

      <g strokeLinecap="round" strokeLinejoin="round">
        {ZH_STROKES.map((st, idx) => {
          const sp = seg(p, st.s, st.e);
          if (sp <= 0.002) return null;
          return (
            <path
              key={`z-${idx}`}
              d={st.d}
              stroke={`url(#${idPrefix}-zh)`}
              strokeWidth={st.w}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - sp}
            />
          );
        })}
      </g>
    </svg>
  );
};
