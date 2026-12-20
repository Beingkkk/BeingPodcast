import { useLayoutEffect, useRef } from 'react';
import type { RectBox } from '../context/SpatialTransitionContext';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { getTargetCanvasDpr, isCompactViewportOrTouch } from '../lib/perfProfile';

export type VortexDirection = 'dive' | 'emerge';

interface VortexPortalCanvasProps {
  coverUrl: string;
  sourceImage?: HTMLImageElement | null;
  direction: VortexDirection;
  fromRect?: RectBox | null;
  toRect?: RectBox | null;
  palette?: CoverPalette;
  durationMs?: number;
  onLanded?: () => void;
  onComplete: () => void;
}

const VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
}
`;

function buildFragmentShaderSource(mobileQuality: boolean): string {
  return `
precision ${mobileQuality ? 'mediump' : 'highp'} float;

varying vec2 v_uv;

uniform sampler2D u_tex;
uniform float u_t;
uniform float u_spin;
uniform float u_mode;        // 0.0 = dive-into-painting, 1.0 = emerge-from-painting
uniform vec2 u_res;
uniform vec4 u_fromRect;     // cx, cy, halfW, halfH (normalized 0..1, Y-down)
uniform vec4 u_toRect;       // cx, cy, halfW, halfH (normalized 0..1, Y-down)
uniform float u_hasTarget;   // 1.0 when valid toRect is locked
uniform vec3 u_primary;
uniform vec3 u_secondary;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float smootherstep(float e0, float e1, float x) {
  float k = clamp((x - e0) / max(e1 - e0, 0.0001), 0.0, 1.0);
  return k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
}

// 精确圆角方框 SDF：支持 1:1 精密建筑方框 <-> 完美正圆光学画窗丝滑形变
float sdRoundedBox(vec2 p, vec2 b, float rad) {
  vec2 q = abs(p) - b + vec2(rad);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float silkFbm(vec2 p) {
  ${
    mobileQuality
      ? 'return noise2(p);'
      : `float v = 0.62 * noise2(p);
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  v += 0.38 * noise2(rot * p * 1.9 + vec2(3.1, 7.4));
  return v;`
  }
}

// 提纯油画采色饱和度，避免厚涂星涡发灰发白
vec3 boostPaintSaturation(vec3 c, float sat) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(luma), c, sat), 0.0, 1.0);
}

// 对数螺旋流线型印象派油画笔触层（360° mod 周期包裹零接缝；细长流带彼此缠绕而非分散圆点）
vec4 impastoSpiralLayer(
  float theta,
  float logR,
  float t,
  float dirSign,
  float cols,
  float bandFreq,
  float flowSpeed,
  float twistScale,
  float seedOff,
  vec3 primaryCol,
  vec3 secondaryCol
) {
  float wrappedAngle = mod(theta + PI, TAU) / TAU;
  float spiralU = wrappedAngle * cols - dirSign * (logR * twistScale - t * flowSpeed);
  float spiralV = logR * bandFreq + sin(theta * 2.0 - dirSign * t * 2.0) * 0.22 - dirSign * t * 0.9;

  // 行间半格错缝，消除规整经纬网格感
  float rowIdx = floor(spiralV);
  float rowShift = mod(rowIdx, 2.0) * 0.5 + (hash21(vec2(rowIdx, seedOff)) - 0.5) * 0.35;
  float shiftedU = spiralU + rowShift;

  vec2 cellId = vec2(floor(shiftedU), rowIdx);
  vec2 cellUv = vec2(fract(shiftedU) - 0.5, fract(spiralV) - 0.5);
  vec2 wrappedId = vec2(mod(cellId.x, cols), cellId.y);

  float r1 = hash21(wrappedId + vec2(seedOff, seedOff * 1.7));
  float r2 = hash21(wrappedId + vec2(17.3 + seedOff, 9.1));
  float r3 = hash21(wrappedId + vec2(31.7, 5.9 + seedOff));

  vec2 lp = cellUv - vec2((r1 - 0.5) * 0.14, (r2 - 0.5) * 0.18);
  // 细长流线型油画刷痕：切向绵长、径向纤细，形成梵高《星月夜》般的笔触流带
  float halfLen = 0.44 + r2 * 0.1;
  float halfWid = 0.28 + r3 * 0.14;
  lp.y += (r1 - 0.5) * 0.12 * sin(lp.x * 5.2);

  float xNorm = lp.x / halfLen;
  float yNorm = lp.y / halfWid;
  float strokeEnv = (1.0 - smoothstep(0.68, 1.06, abs(xNorm))) * (1.0 - smoothstep(0.45, 1.04, abs(yNorm)));

  // 细密猪鬃平行刷丝 + 首尾干刷飞白
  float bristle = 0.56 + 0.44 * sin(lp.y * 42.0 + r1 * 16.0 + lp.x * 3.0);
  float dryTip = smoothstep(1.06, 0.52, abs(xNorm) + (1.0 - bristle) * 0.26);
  float alpha = strokeEnv * dryTip * (0.52 + 0.48 * bristle) * (0.55 + 0.45 * r3);

  // 直接从当集油画封面外围对应方位采出纯正油彩并拉浓色温，零灰白洗色
  float sampleAngle = ((wrappedId.x + 0.5) / cols) * TAU - PI;
  vec2 texUv = clamp(vec2(0.5) + vec2(cos(sampleAngle), sin(sampleAngle)) * (0.34 + 0.12 * r2), 0.04, 0.96);
  vec3 paintCol = boostPaintSaturation(texture2D(u_tex, texUv).rgb, 1.42);
  vec3 paletteBlend = boostPaintSaturation(mix(primaryCol, secondaryCol, r3), 1.32);
  vec3 col = mix(paintCol, paletteBlend, 0.42);

  // 极细暖金迎光脊线（克制点亮而不把色块漂白）
  float ridge = exp(-pow((yNorm + 0.34) / 0.2, 2.0)) * smoothstep(0.95, 0.2, abs(xNorm));
  vec3 ridgeGold = mix(col * 1.35, vec3(0.94, 0.80, 0.52), 0.48);
  col = mix(col, ridgeGold, ridge * 0.28);

  return vec4(col, alpha);
}

void main() {
  float t = clamp(u_t, 0.0, 1.0);
  float spinT = max(u_spin, 0.0);
  vec2 fragPx = v_uv * u_res;
  vec2 fullCenterPx = u_res * 0.5;
  float minDim = min(u_res.x, u_res.y);
  // 居中画幅严格保持清晰自然尺寸（<= 424px，永不超过 768px 原图分辨率，彻底零放大失真）
  float stageHalf = clamp(minDim * 0.235, 92.0, 212.0);

  vec2 fromCenterPx = u_fromRect.xy * u_res;
  vec2 fromHalfPx = max(u_fromRect.zw * u_res, vec2(24.0));
  vec2 toCenterPx = u_toRect.xy * u_res;
  vec2 toHalfPx = max(u_toRect.zw * u_res, vec2(24.0));

  vec2 artCenterPx;
  vec2 artHalfPx;
  float dirSign;
  float surroundEnv;      // 周围旋转特效总强度
  float circleMorph;      // 0 = 利落 1:1 建筑方框，1 = 正圆星盘画窗
  float artOpacity;       // 中央真迹透明度
  float veilEnv;          // 暗房压光帷幕强度
  float ringExpand;       // 周围星盘光环舒展/收拢倍率
  float openEyeRadius;    // 穿透画境时的中心视界洞开半径
  float frameLockGlint;   // 起势/落框 1:1 建筑细框微光

  if (u_mode < 0.5) {
    float moveT = smootherstep(0.0, 0.36, t);
    float revealT = smootherstep(0.62, 0.96, t);
    artCenterPx = mix(fromCenterPx, fullCenterPx, moveT);
    artHalfPx = mix(fromHalfPx, vec2(stageHalf), moveT) * (1.0 + revealT * 0.06);
    dirSign = 1.0;
    surroundEnv = smootherstep(0.06, 0.36, t) * (1.0 - smootherstep(0.76, 0.98, t));
    circleMorph = smootherstep(0.10, 0.38, t);
    artOpacity = 1.0 - smootherstep(0.58, 0.80, t);
    veilEnv = smootherstep(0.03, 0.24, t) * (1.0 - smootherstep(0.84, 1.0, t));
    ringExpand = 1.0 + revealT * 2.55;
    openEyeRadius = revealT * 4.2;
    frameLockGlint = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.08, 0.24, t));
  } else {
    float closeT = 1.0 - smootherstep(0.0, 0.30, t);
    float returnT = smootherstep(0.48, 0.90, t);
    vec2 destCenterPx = u_hasTarget > 0.5 ? toCenterPx : fullCenterPx;
    vec2 destHalfPx = u_hasTarget > 0.5 ? toHalfPx : vec2(stageHalf);
    artCenterPx = mix(fullCenterPx, destCenterPx, returnT);
    artHalfPx = mix(vec2(stageHalf), destHalfPx, returnT);
    dirSign = -1.0;
    surroundEnv = smootherstep(0.04, 0.28, t) * (1.0 - smootherstep(0.56, 0.88, t));
    circleMorph = 1.0 - smootherstep(0.48, 0.80, t);
    artOpacity = u_hasTarget > 0.5
      ? smootherstep(0.12, 0.32, t) * (1.0 - smootherstep(0.92, 1.0, t))
      : smootherstep(0.12, 0.32, t) * (1.0 - smootherstep(0.68, 1.0, t));
    veilEnv = smootherstep(0.02, 0.20, t) * (1.0 - smootherstep(0.58, 0.90, t));
    ringExpand = 1.0 + closeT * 2.45 - returnT * 0.16;
    openEyeRadius = closeT * 4.2;
    frameLockGlint = u_hasTarget > 0.5
      ? smoothstep(0.78, 0.89, t) * (1.0 - smoothstep(0.91, 1.0, t))
      : 0.0;
  }

  vec2 d = (fragPx - artCenterPx) / max(artHalfPx, vec2(1.0));
  float r = length(d);
  float theta = atan(d.y, d.x);
  float pxScale = 1.0 / max(min(artHalfPx.x, artHalfPx.y), 1.0);
  float aa = max(pxScale * 1.4, 0.003);

  // PART 1：居中清晰真迹（100% 原分辨率直采）
  float cornerRad = mix(0.012, 1.0, circleMorph);
  float boxSdf = sdRoundedBox(d, vec2(1.0), cornerRad);
  float artMask = (1.0 - smoothstep(-aa * 0.5, aa * 1.1, boxSdf)) * artOpacity;

  vec2 artUv = clamp(d * 0.5 + 0.5, 0.001, 0.999);
  vec3 artCol = texture2D(u_tex, artUv).rgb;

  vec3 obsidian = vec3(0.039, 0.043, 0.055);
  vec3 champagneGold = vec3(0.85, 0.70, 0.44);
  vec3 warmGold = vec3(0.95, 0.85, 0.62);
  vec3 softIvory = vec3(0.96, 0.94, 0.89);

  float innerRim = smoothstep(-0.08, 0.0, boxSdf) * circleMorph * surroundEnv;
  artCol = mix(artCol, artCol * 0.92 + champagneGold * 0.14, innerRim * 0.45);

  float bezelLine = smoothstep(aa * 1.8, aa * 0.25, abs(boxSdf));
  float bezelCrescent = 0.28 + 0.72 * pow(0.5 + 0.5 * cos(theta * 2.0 - spinT * 5.0 * dirSign), 2.8);
  float bezelGlow = bezelLine * mix(0.45, 0.88 * bezelCrescent, circleMorph) * max(surroundEnv, frameLockGlint);
  float bezelSoftHalo = exp(-pow(boxSdf / max(0.045, aa * 4.0), 2.0)) * circleMorph * surroundEnv * 0.30 * bezelCrescent;

  // PART 2：真迹周围的 360° 印象派笔触星涡 + 精密香槟金天文星盘
  float rRing = r / max(ringExpand, 0.001);
  float logR = log(max(rRing, 0.72));

  float spiralA = theta - dirSign * (logR * 2.8 - spinT * 4.4);
  vec2 flowDir1 = vec2(cos(spiralA), sin(spiralA));
  float neb1 = silkFbm(flowDir1 * 1.25 + vec2(logR * 1.15 - spinT * 1.8 * dirSign, logR * 0.55));

  float spiralB = theta * 2.0 - dirSign * (logR * 3.6 - spinT * 5.2);
  vec2 flowDir2 = vec2(cos(spiralB), sin(spiralB));
  float neb2 = ${mobileQuality ? 'neb1' : 'silkFbm(flowDir2 * 1.1 + vec2(4.1, -2.6 + spinT * 1.2 * dirSign))'};

  float arm3 = 0.5 + 0.5 * cos(theta * 3.0 - dirSign * (logR * 5.6 - spinT * 6.0) + (neb1 - 0.5) * 1.6);
  float arm2 = 0.5 + 0.5 * cos(theta * 2.0 - dirSign * (logR * 4.0 - spinT * 4.5) - (neb2 - 0.5) * 1.4);
  float silkArms = (pow(arm3, 2.2) * 0.56 + pow(arm2, 2.5) * 0.36) * (0.42 + 0.58 * neb1);

  vec3 primaryRich = clamp(u_primary * 1.22, 0.0, 1.0);
  vec3 secondaryRich = clamp(mix(u_secondary, champagneGold, 0.38) * 1.14, 0.0, 1.0);
  vec3 paintingAuraHue = mix(primaryRich, secondaryRich, neb1 * 0.58);

  float radialOuterMask = smoothstep(0.86, 1.08, rRing) * exp(-max(rRing - 1.0, 0.0) * 0.64);
  float nearRimGlow = exp(-pow(max(rRing - 1.02, 0.0) / 0.28, 2.0)) * smoothstep(0.84, 1.02, rRing);

  // 程序化旋转印象派厚涂长笔触双层错位交织（流线缠绕如星空油画，零分离圆点网格）
  vec4 strokeBroad = impastoSpiralLayer(
    theta, logR, spinT, dirSign,
    7.0, 11.5, 1.9, 2.5, 3.7,
    primaryRich, secondaryRich
  );
  ${
    mobileQuality
      ? 'vec4 strokeFine = vec4(0.0);'
      : `vec4 strokeFine = impastoSpiralLayer(
    theta + 0.44, logR + 0.055, spinT, dirSign,
    11.0, 17.0, 2.5, 3.4, 19.3,
    secondaryRich, mix(primaryRich, champagneGold, 0.45)
  );`
  }

  float strokeArmBoost = 0.56 + 0.44 * smoothstep(0.14, 0.88, arm3 * 0.68 + arm2 * 0.38);
  vec3 strokeFieldCol = strokeBroad.rgb * strokeBroad.a * 0.52 * strokeArmBoost
    + strokeFine.rgb * strokeFine.a * 0.38 * (0.58 + 0.42 * arm2);
  float strokeEnergy = clamp(strokeBroad.a * 0.65 + strokeFine.a * 0.45, 0.0, 1.0);

  vec3 softNebulaCol = mix(paintingAuraHue, mix(secondaryRich, champagneGold, 0.42), neb2 * 0.44)
    * (silkArms * 0.86 + nearRimGlow * 0.54);
  vec3 nebulaCol = (softNebulaCol + strokeFieldCol * 0.92) * radialOuterMask * surroundEnv;
  nebulaCol += warmGold * pow(arm3, 4.0) * (0.26 + strokeEnergy * 0.5) * radialOuterMask * surroundEnv * 0.22;

  float ringAa = aa / max(ringExpand, 0.001);

  float rArc = 1.18;
  float arcTheta = mod(theta + spinT * 2.5 * dirSign + PI, TAU);
  float halfArcSpan = mod(arcTheta, PI);
  float arcMask = smoothstep(0.15, 0.45, halfArcSpan) * (1.0 - smoothstep(2.05, 2.35, halfArcSpan));
  float innerArcLine = smoothstep(ringAa * 1.6, ringAa * 0.22, abs(rRing - rArc)) * arcMask * 0.62;
  float nodeAngleDist = min(abs(halfArcSpan - 0.30), abs(halfArcSpan - 2.20)) * rArc;
  float nodeDot = exp(-((rRing - rArc) * (rRing - rArc) + nodeAngleDist * nodeAngleDist) / max(ringAa * ringAa * 16.0, 0.00025)) * 0.92;

  float rScale = 1.46;
  float scaleAngle = theta - spinT * 1.35 * dirSign;
  float scaleRing = smoothstep(ringAa * 1.35, ringAa * 0.2, abs(rRing - rScale)) * 0.24;

  float majorStep = TAU / 12.0;
  float majorLocal = abs(mod(scaleAngle + majorStep * 0.5, majorStep) - majorStep * 0.5);
  float majorTick = smoothstep(0.032 + ringAa, 0.008, abs(rRing - rScale))
    * smoothstep(ringAa * 1.35, ringAa * 0.22, majorLocal * rScale) * 0.66;

  float minorStep = TAU / 60.0;
  float minorLocal = abs(mod(scaleAngle + minorStep * 0.5, minorStep) - minorStep * 0.5);
  float minorTick = smoothstep(0.013 + ringAa, 0.003, abs(rRing - rScale))
    * smoothstep(ringAa * 1.1, ringAa * 0.2, minorLocal * rScale) * 0.28;

  float rOuter = 1.84;
  float outerAngle = theta + spinT * 0.72 * dirSign;
  float dashWave = smoothstep(0.2, 0.65, sin(outerAngle * 36.0));
  float outerDashRing = smoothstep(ringAa * 1.2, ringAa * 0.2, abs(rRing - rOuter)) * dashWave * 0.18;
  float cardStep = TAU / 4.0;
  float cardLocal = abs(mod(outerAngle + cardStep * 0.5, cardStep) - cardStep * 0.5);
  float cardTick = smoothstep(0.048 + ringAa, 0.012, abs(rRing - rOuter))
    * smoothstep(ringAa * 1.3, ringAa * 0.22, cardLocal * rOuter) * 0.42;

  float astrolabeTotal = (innerArcLine + nodeDot + scaleRing + majorTick + minorTick + outerDashRing + cardTick)
    * surroundEnv;

  float starGlow = 0.0;
  if (surroundEnv > 0.02 && rRing > 1.04 && rRing < 3.2) {
    float sTheta = theta - dirSign * (logR * 2.1 - spinT * 3.0);
    vec2 cell = vec2(sTheta * (24.0 / TAU), logR * 5.6 - spinT * 3.6 * dirSign);
    vec2 cellId = floor(cell);
    vec2 cellUv = fract(cell) - 0.5;
    float rnd = hash21(cellId);
    if (rnd > 0.85) {
      vec2 jitterPos = vec2(hash21(cellId + 7.1) - 0.5, hash21(cellId + 19.3) - 0.5) * 0.48;
      vec2 delta = (cellUv - jitterPos) * vec2(1.2, 3.6);
      float spark = exp(-dot(delta, delta) * 56.0);
      float twinkle = 0.5 + 0.5 * sin(spinT * 12.0 + rnd * 42.0);
      float starFade = smoothstep(1.04, 1.24, rRing) * exp(-max(rRing - 1.2, 0.0) * 0.62);
      starGlow = spark * twinkle * starFade * surroundEnv * 0.85;
    }
  }

  // PART 3：视界洞开/合拢蒙版与最终暗房合成
  float eyeMask = openEyeRadius > 0.001
    ? smoothstep(openEyeRadius - 0.52, openEyeRadius + 0.14, r)
    : 1.0;

  vec3 goldAccent = mix(champagneGold, warmGold, 0.44);
  vec3 bgCol = mix(obsidian, u_primary * 0.14, 0.22 * surroundEnv)
    + nebulaCol
    + goldAccent * (astrolabeTotal + bezelSoftHalo)
    + mix(warmGold, softIvory, 0.35) * starGlow;

  float grain = (ign(fragPx + fract(spinT * 27.13) * 73.0) - 0.5) * 0.016 * veilEnv;
  bgCol += vec3(grain);

  float bgAlpha = veilEnv * mix(0.985, 0.93, smoothstep(1.0, 3.2, r)) * eyeMask;
  float haloAlpha = clamp((astrolabeTotal * 0.85 + starGlow * 0.72 + bezelGlow + bezelSoftHalo) * eyeMask, 0.0, 1.0);
  float surroundAlpha = clamp(max(bgAlpha, haloAlpha), 0.0, 1.0);
  vec3 surroundCol = surroundAlpha > 0.001
    ? mix(goldAccent, bgCol, clamp(bgAlpha / surroundAlpha, 0.0, 1.0))
    : goldAccent;

  float finalAlpha = clamp(artMask + surroundAlpha * (1.0 - artMask), 0.0, 1.0);
  vec3 finalCol = finalAlpha > 0.001
    ? (artCol * artMask + surroundCol * surroundAlpha * (1.0 - artMask)) / finalAlpha
    : vec3(0.0);

  float crispBezel = bezelGlow * (1.0 - smoothstep(0.66, 0.88, openEyeRadius * 0.25));
  finalCol = mix(finalCol, goldAccent, clamp(crispBezel * 0.85, 0.0, 1.0));
  finalAlpha = clamp(max(finalAlpha, crispBezel * 0.92), 0.0, 1.0);

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), finalAlpha);
}
`;
}

// 缓存已解码的封面图片对象（有界 LRU 防长期浏览显存堆积）；同源图片直用浏览器缓存（零重复 CORS 请求）
const MAX_VORTEX_IMAGE_CACHE = 24;
const imageCache = new Map<string, HTMLImageElement>();
const imageInflight = new Map<string, Promise<HTMLImageElement>>();

function setBoundedImageCache(url: string, img: HTMLImageElement): void {
  if (imageCache.has(url)) {
    imageCache.delete(url);
  }
  while (imageCache.size >= MAX_VORTEX_IMAGE_CACHE) {
    const oldest = imageCache.keys().next().value;
    if (!oldest) break;
    imageCache.delete(oldest);
  }
  imageCache.set(url, img);
}

function isCrossOriginUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function normalizeUrlHref(url: string): string {
  if (typeof window === 'undefined') return url;
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

function resolveReadyCoverImage(
  coverUrl: string,
  sourceImage?: HTMLImageElement | null
): HTMLImageElement | null {
  const crossOrigin = isCrossOriginUrl(coverUrl);
  if (
    sourceImage &&
    sourceImage.complete &&
    sourceImage.naturalWidth > 0 &&
    (!crossOrigin || sourceImage.crossOrigin === 'anonymous')
  ) {
    const srcCandidate = sourceImage.currentSrc || sourceImage.src;
    if (!srcCandidate || normalizeUrlHref(srcCandidate) === normalizeUrlHref(coverUrl)) {
      return sourceImage;
    }
  }

  const cached = imageCache.get(coverUrl);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return cached;
  }
  return null;
}

function loadCoverImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  const pending = imageInflight.get(url);
  if (pending) return pending;

  const task = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (isCrossOriginUrl(url)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => {
      const done = () => {
        setBoundedImageCache(url, img);
        resolve(img);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    };
    img.onerror = reject;
    img.src = url;
  }).finally(() => {
    imageInflight.delete(url);
  });

  imageInflight.set(url, task);
  return task;
}

function isDiveDestinationReady(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return true;
  const routeEl = document.querySelector('[data-route-group="episode"]') as HTMLElement | null;
  const pageEl = document.querySelector('[data-testid="spread-right-page"]') as HTMLElement | null;
  if (!routeEl || !pageEl) return false;
  const routeOpacity = Number.parseFloat(window.getComputedStyle(routeEl).opacity || '1');
  const pageOpacity = Number.parseFloat(window.getComputedStyle(pageEl).opacity || '1');
  return routeOpacity >= 0.35 && pageOpacity >= 0.35;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface VortexWebGLRuntime {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  quadBuf: WebGLBuffer;
  texture: WebGLTexture;
  posLoc: number;
  uTex: WebGLUniformLocation | null;
  uT: WebGLUniformLocation | null;
  uSpin: WebGLUniformLocation | null;
  uMode: WebGLUniformLocation | null;
  uRes: WebGLUniformLocation | null;
  uFromRect: WebGLUniformLocation | null;
  uToRect: WebGLUniformLocation | null;
  uHasTarget: WebGLUniformLocation | null;
  uPrimary: WebGLUniformLocation | null;
  uSecondary: WebGLUniformLocation | null;
  lastUploadedUrl: string;
  contextLost: boolean;
}

let pooledRuntime: VortexWebGLRuntime | null = null;

function createVortexRuntime(): VortexWebGLRuntime | null {
  if (typeof document === 'undefined') return null;
  const mobileQuality = isCompactViewportOrTouch();

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('data-testid', 'vortex-portal-canvas');
  canvas.className = 'pointer-events-none block h-full w-full';

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: mobileQuality ? 'default' : 'high-performance',
  });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, buildFragmentShaderSource(mobileQuality));
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const quadBuf = gl.createBuffer();
  const texture = gl.createTexture();
  if (!quadBuf || !texture) {
    if (quadBuf) gl.deleteBuffer(quadBuf);
    if (texture) gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const runtime: VortexWebGLRuntime = {
    canvas,
    gl,
    program,
    quadBuf,
    texture,
    posLoc: gl.getAttribLocation(program, 'a_pos'),
    uTex: gl.getUniformLocation(program, 'u_tex'),
    uT: gl.getUniformLocation(program, 'u_t'),
    uSpin: gl.getUniformLocation(program, 'u_spin'),
    uMode: gl.getUniformLocation(program, 'u_mode'),
    uRes: gl.getUniformLocation(program, 'u_res'),
    uFromRect: gl.getUniformLocation(program, 'u_fromRect'),
    uToRect: gl.getUniformLocation(program, 'u_toRect'),
    uHasTarget: gl.getUniformLocation(program, 'u_hasTarget'),
    uPrimary: gl.getUniformLocation(program, 'u_primary'),
    uSecondary: gl.getUniformLocation(program, 'u_secondary'),
    lastUploadedUrl: '',
    contextLost: false,
  };

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      runtime.contextLost = true;
      runtime.lastUploadedUrl = '';
      if (pooledRuntime === runtime) {
        pooledRuntime = null;
      }
    },
    false
  );

  return runtime;
}

function acquireVortexRuntime(): VortexWebGLRuntime | null {
  if (pooledRuntime && !pooledRuntime.contextLost && !pooledRuntime.gl.isContextLost()) {
    return pooledRuntime;
  }
  pooledRuntime = createVortexRuntime();
  return pooledRuntime;
}

/**
 * 在首屏空闲期预热并缓存唯一 WebGL 上下文与已编译着色器程序，
 * 消除首次点击「翻开这一篇」时的冷编译停顿，同时整个会话永不超过 1 个 WebGL 上下文。
 */
export function warmUpVortexPortal(): void {
  if (typeof window === 'undefined') return;
  try {
    acquireVortexRuntime();
  } catch {
    // 浏览器禁用 WebGL 时静默跳过
  }
}

function toNormalizedRect(
  rect: RectBox | null | undefined,
  vw: number,
  vh: number
): [number, number, number, number] {
  if (!rect || vw <= 0 || vh <= 0) {
    return [0.5, 0.5, 0.2, 0.2];
  }
  return [
    (rect.left + rect.width * 0.5) / vw,
    (rect.top + rect.height * 0.5) / vh,
    (rect.width * 0.5) / vw,
    (rect.height * 0.5) / vh,
  ];
}

/**
 * GPU WebGL「居中锐利真迹 × 环绕星盘旋涡」空间穿越传送门（热复用池化 + 移动端降采）：
 * 1. 全会话复用唯一 WebGL 上下文与已编译着色器，零冷编译停顿、零上下文配额告警；
 * 2. 移动端使用 dpr=1 + mediump + 单层丝绸噪声，完整保留旋转星盘仪式感同时压降 75% 片元计算量；
 * 3. 真迹始终原生分辨率直采、首尾严守 1:1 建筑画框与像素级落位，全程满屏铺底零黑边。
 */
export function VortexPortalCanvas({
  coverUrl,
  sourceImage,
  direction,
  fromRect,
  toRect,
  palette = DEFAULT_STUDY_PALETTE,
  durationMs = 1020,
  onLanded,
  onComplete,
}: VortexPortalCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sourceImageRef = useRef<HTMLImageElement | null | undefined>(sourceImage);
  sourceImageRef.current = sourceImage;
  const toRectRef = useRef<RectBox | null | undefined>(toRect);
  toRectRef.current = toRect;
  const onLandedRef = useRef(onLanded);
  onLandedRef.current = onLanded;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let rafId = 0;

    const runtime = acquireVortexRuntime();
    if (!runtime) {
      const fallbackTimer = window.setTimeout(() => {
        if (!cancelled) onCompleteRef.current();
      }, 420);
      return () => {
        cancelled = true;
        window.clearTimeout(fallbackTimer);
      };
    }

    const { canvas, gl, program, quadBuf, texture, posLoc } = runtime;
    host.appendChild(canvas);

    let cssW = 0;
    let cssH = 0;
    let currentDpr = 0;

    const resize = () => {
      const nextW = canvas.clientWidth || window.innerWidth;
      const nextH = canvas.clientHeight || window.innerHeight;
      const nextDpr = getTargetCanvasDpr(1, 2);
      if (nextW === cssW && nextH === cssH && nextDpr === currentDpr) return;
      cssW = nextW;
      cssH = nextH;
      currentDpr = nextDpr;
      canvas.width = Math.max(1, Math.round(cssW * currentDpr));
      canvas.height = Math.max(1, Math.round(cssH * currentDpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const uploadCoverTexture = (img: HTMLImageElement): boolean => {
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (runtime.lastUploadedUrl !== coverUrl) {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          if (gl.getError() !== gl.NO_ERROR) {
            imageCache.delete(coverUrl);
            return false;
          }
          runtime.lastUploadedUrl = coverUrl;
          setBoundedImageCache(coverUrl, img);
        }
        return true;
      } catch {
        imageCache.delete(coverUrl);
        return false;
      }
    };

    const startRender = (img: HTMLImageElement): boolean => {
      if (cancelled || runtime.contextLost || gl.isContextLost()) return true;
      if (!uploadCoverTexture(img)) {
        return false;
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.disable(gl.BLEND);

      let lastNow = performance.now();
      let phaseElapsedMs = 0;
      let spinElapsedMs = 0;
      let holdElapsedMs = 0;
      let landedNotified = false;
      let lockedToRect: RectBox | null | undefined = toRectRef.current;

      const HOLD_PHASE_MS = durationMs * 0.55;
      const MAX_HOLD_MS = 900;

      const drawFrame = (progress: number, spinProgress: number) => {
        const vw = canvas.clientWidth || window.innerWidth;
        const vh = canvas.clientHeight || window.innerHeight;
        if (vw !== cssW || vh !== cssH) {
          resize();
        }

        if (direction !== 'emerge' || progress <= 0.48) {
          if (toRectRef.current) {
            lockedToRect = toRectRef.current;
          }
        }

        const fromN = toNormalizedRect(fromRect, vw, vh);
        const target = lockedToRect;
        const toN = toNormalizedRect(target, vw, vh);

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(runtime.uTex, 0);
        gl.uniform1f(runtime.uT, progress);
        gl.uniform1f(runtime.uSpin, spinProgress);
        gl.uniform1f(runtime.uMode, direction === 'dive' ? 0.0 : 1.0);
        gl.uniform2f(runtime.uRes, vw, vh);
        gl.uniform4f(runtime.uFromRect, fromN[0], fromN[1], fromN[2], fromN[3]);
        gl.uniform4f(runtime.uToRect, toN[0], toN[1], toN[2], toN[3]);
        gl.uniform1f(runtime.uHasTarget, target ? 1.0 : 0.0);
        gl.uniform3f(
          runtime.uPrimary,
          palette.primary[0] / 255,
          palette.primary[1] / 255,
          palette.primary[2] / 255
        );
        gl.uniform3f(
          runtime.uSecondary,
          palette.secondary[0] / 255,
          palette.secondary[1] / 255,
          palette.secondary[2] / 255
        );

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };

      // 首帧同步落画，彻底消除点击瞬间与首个 rAF 之间的黑屏空窗
      drawFrame(0, 0);

      const render = (now: number) => {
        if (cancelled || runtime.contextLost || gl.isContextLost()) return;
        const dt = Math.min(64, Math.max(0, now - lastNow));
        lastNow = now;
        spinElapsedMs += dt;

        if (
          direction === 'dive' &&
          phaseElapsedMs <= HOLD_PHASE_MS &&
          phaseElapsedMs + dt >= HOLD_PHASE_MS &&
          holdElapsedMs < MAX_HOLD_MS &&
          !isDiveDestinationReady()
        ) {
          // 目标单篇页仍在首次挂载或淡入时，保持漩涡居中厚涂旋转而不提前洞开成黑洞
          phaseElapsedMs = HOLD_PHASE_MS;
          holdElapsedMs += dt;
        } else {
          phaseElapsedMs += dt;
        }

        const progress = Math.min(1, Math.max(0, phaseElapsedMs / durationMs));
        const spinProgress = Math.max(0, spinElapsedMs / durationMs);
        if (!landedNotified && progress >= 0.89) {
          landedNotified = true;
          onLandedRef.current?.();
        }

        drawFrame(progress, spinProgress);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(render);
        } else {
          onCompleteRef.current();
        }
      };

      rafId = window.requestAnimationFrame(render);
      return true;
    };

    const readyImg = resolveReadyCoverImage(coverUrl, sourceImageRef.current);
    if (readyImg && startRender(readyImg)) {
      // 已同步首帧起绘
    } else {
      loadCoverImage(coverUrl)
        .then((img) => {
          if (!startRender(img) && !cancelled) {
            onCompleteRef.current();
          }
        })
        .catch(() => {
          if (!cancelled) onCompleteRef.current();
        });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (!runtime.contextLost && !gl.isContextLost()) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, [coverUrl, direction, fromRect, palette, durationMs]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
