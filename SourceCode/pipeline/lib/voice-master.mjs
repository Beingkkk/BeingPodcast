import { readPcm16MonoWav, writePcmWav } from './wav-utils.mjs';

export const DEFAULT_VOICE_MASTER_OPTIONS = Object.freeze({
  enabled: true,
  targetLufs: -15.6, // Relative-gated K-weighted LUFS (~ -16.3 active LUFS, matching site slogans & EP03/EP07)
  ceilingDbfs: -1.0, // True-peak ceiling (-1.0 dBFS ~= 0.89125) leaving mixer headroom
  highpassHz: 65,
});

// Unified audibility gate (~ -50.5 dBFS) so room-tone / low-level breath is never amplified into hiss.
export const MIN_AUDIBLE_RMS = 0.003;
// Global cap on positive sentence loudness boost relative to raw input (prevents extreme multi-stage noise lift).
export const MAX_TOTAL_BOOST_DB = 16.0;

function isAudibleSlice(slice, sampleRate) {
  return slice.length >= Math.floor(sampleRate * 0.05) && sliceRms(slice, 0, slice.length) >= MIN_AUDIBLE_RMS;
}

function dbFromLinear(v) {
  return 20 * Math.log10(Math.max(1e-9, v));
}

function linearFromDb(d) {
  return Math.pow(10, d / 20);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function sliceRms(arr, start = 0, end = arr.length) {
  let sum = 0;
  const count = Math.max(1, end - start);
  for (let i = start; i < end; i += 1) {
    sum += arr[i] * arr[i];
  }
  return Math.sqrt(sum / count);
}

function biquadFilter(x, b0, b1, b2, a1, a2) {
  const y = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i += 1) {
    const x0 = x[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    y[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return y;
}

function highpassCoeffs(sampleRate, fc, q = 0.7071) {
  const safeFc = Math.min(fc, sampleRate * 0.45);
  const w0 = (2 * Math.PI * safeFc) / sampleRate;
  const c = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0];
}

/**
 * Forward-backward (zero-phase) highpass filter for DC/subsonic rumble cleanup without phase shift.
 */
function zeroPhaseHighpass(x, sampleRate, fc = 65) {
  if (fc <= 0 || x.length < 16) return Float64Array.from(x);
  const [b0, b1, b2, a1, a2] = highpassCoeffs(sampleRate, fc, 0.7071);
  const fwd = biquadFilter(x, b0, b1, b2, a1, a2);
  const rev = new Float64Array(fwd.length);
  for (let i = 0; i < fwd.length; i += 1) {
    rev[i] = fwd[fwd.length - 1 - i];
  }
  const bwd = biquadFilter(rev, b0, b1, b2, a1, a2);
  const out = new Float64Array(bwd.length);
  for (let i = 0; i < bwd.length; i += 1) {
    out[i] = bwd[bwd.length - 1 - i];
  }
  return out;
}

/**
 * ITU-R BS.1770 K-weighting filter (stage 1: +4 dB high-shelf at 1500 Hz; stage 2: 38 Hz RLB highpass).
 */
export function kWeightSignal(x, sampleRate) {
  const fc = Math.min(1500, sampleRate * 0.4);
  const A = Math.pow(10, 4.0 / 40);
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const c = Math.cos(w0);
  const s = Math.sin(w0);
  const alpha = (s / 2) * Math.sqrt((A + 1 / A) * (1 / 0.7071 - 1) + 2);
  const sq = 2 * Math.sqrt(A) * alpha;
  const a0 = A + 1 - (A - 1) * c + sq;
  const b0 = (A * (A + 1 + (A - 1) * c + sq)) / a0;
  const b1 = (-2 * A * (A - 1 + (A + 1) * c)) / a0;
  const b2 = (A * (A + 1 + (A - 1) * c - sq)) / a0;
  const a1 = (2 * (A - 1 - (A + 1) * c)) / a0;
  const a2 = (A + 1 - (A - 1) * c - sq) / a0;
  const shelf = biquadFilter(x, b0, b1, b2, a1, a2);
  const [hb0, hb1, hb2, ha1, ha2] = highpassCoeffs(sampleRate, 38, 0.5);
  return biquadFilter(shelf, hb0, hb1, hb2, ha1, ha2);
}

/**
 * Measure EBU R128-style relative-gated (-10 dB) K-weighted active loudness on 30 ms frames.
 */
export function measureRelativeGatedLufs(seg, sampleRate, kwPrecomputed = null) {
  if (!seg || seg.length === 0) return -120;
  const kw = kwPrecomputed || kWeightSignal(seg, sampleRate);
  const win = Math.max(1, Math.floor(sampleRate * 0.03));
  const hop = Math.max(1, Math.floor(sampleRate * 0.01));
  const frameEnergies = [];

  for (let p = 0; p + win <= seg.length; p += hop) {
    let rawSq = 0;
    let kwSq = 0;
    for (let i = p; i < p + win; i += 1) {
      rawSq += seg[i] * seg[i];
      kwSq += kw[i] * kw[i];
    }
    if (Math.sqrt(rawSq / win) > 0.004) {
      frameEnergies.push(kwSq / win);
    }
  }

  if (frameEnergies.length < 3) {
    const energy = sliceRms(kw, 0, kw.length) ** 2;
    return -0.691 + 10 * Math.log10(Math.max(1e-12, energy));
  }

  const ungatedMean = frameEnergies.reduce((sum, e) => sum + e, 0) / frameEnergies.length;
  const relThresh = ungatedMean * 0.1; // -10 dB relative gate
  const gated = frameEnergies.filter((e) => e >= relThresh);
  const gatedMean =
    gated.length >= 2 ? gated.reduce((sum, e) => sum + e, 0) / gated.length : ungatedMean;
  return -0.691 + 10 * Math.log10(Math.max(1e-12, gatedMean));
}

/**
 * Detect exact clone.py TTS sub-part splice boundaries (digital silence runs |x| < 1e-5 lasting >= 28 ms).
 */
export function findSubPartSpans(seg, sampleRate) {
  const minZeroSamples = Math.max(1, Math.floor(sampleRate * 0.028));
  const minPartSamples = Math.floor(sampleRate * 0.4);
  const cuts = [0];
  let zeroStart = -1;

  for (let i = 0; i < seg.length; i += 1) {
    if (Math.abs(seg[i]) < 1e-5) {
      if (zeroStart === -1) zeroStart = i;
    } else {
      if (zeroStart !== -1 && i - zeroStart >= minZeroSamples) {
        const mid = Math.floor((zeroStart + i) / 2);
        if (mid - cuts[cuts.length - 1] >= minPartSamples && seg.length - mid >= minPartSamples) {
          cuts.push(mid);
        }
      }
      zeroStart = -1;
    }
  }
  cuts.push(seg.length);
  const spans = [];
  for (let k = 0; k < cuts.length - 1; k += 1) {
    spans.push([cuts[k], cuts[k + 1]]);
  }
  return spans;
}

/**
 * Find natural comma/breath silence valleys inside a sub-part for smooth clause-level leveling.
 */
export function findClauseSpans(seg, sampleRate, minPauseSec = 0.055, minClauseSec = 0.65) {
  if (seg.length < sampleRate * 1.8) return [[0, seg.length]];
  const win = Math.max(1, Math.floor(sampleRate * 0.02));
  const hop = Math.max(1, Math.floor(sampleRate * 0.01));
  const frameRms = [];

  for (let p = 0; p + win <= seg.length; p += hop) {
    frameRms.push(sliceRms(seg, p, p + win));
  }

  const active = frameRms.filter((r) => r > 0.008).sort((a, b) => a - b);
  const median = active.length > 0 ? active[Math.floor(active.length * 0.5)] : 0.1;
  const quietThresh = clamp(median * linearFromDb(-21), 0.008, 0.022);

  const cuts = [0];
  let i = 0;
  while (i < frameRms.length) {
    if (frameRms[i] >= quietThresh) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < frameRms.length && frameRms[j] < quietThresh) j += 1;
    const pauseDur = ((j - i) * hop) / sampleRate;
    if (pauseDur >= minPauseSec) {
      let minIdx = i;
      for (let k = i + 1; k < j; k += 1) {
        if (frameRms[k] < frameRms[minIdx]) minIdx = k;
      }
      const cutSample = Math.min(seg.length - 1, Math.floor(minIdx * hop + win / 2));
      if (
        cutSample - cuts[cuts.length - 1] >= sampleRate * minClauseSec &&
        seg.length - cutSample >= sampleRate * minClauseSec
      ) {
        cuts.push(cutSample);
      }
    }
    i = j;
  }

  cuts.push(seg.length);
  const spans = [];
  for (let k = 0; k < cuts.length - 1; k += 1) {
    spans.push([cuts[k], cuts[k + 1]]);
  }
  return spans;
}

function applyPiecewiseSmoothGain(seg, sampleRate, spansWithGainDb, rampMs = 110) {
  const n = seg.length;
  const gainDb = new Float64Array(n);
  for (const [a, b, g] of spansWithGainDb) {
    for (let i = a; i < b; i += 1) gainDb[i] = g;
  }

  const halfRamp = Math.floor((sampleRate * rampMs) / 2000);
  for (let idx = 0; idx < spansWithGainDb.length - 1; idx += 1) {
    const [, cut, g1] = spansWithGainDb[idx];
    const [, , g2] = spansWithGainDb[idx + 1];
    if (Math.abs(g2 - g1) < 1e-4) continue;
    const lo = Math.max(0, cut - halfRamp);
    const hi = Math.min(n, cut + halfRamp);
    const len = hi - lo;
    for (let i = lo; i < hi; i += 1) {
      const t = (i - lo) / Math.max(1, len - 1);
      const w = 0.5 * (1 - Math.cos(Math.PI * t));
      gainDb[i] = g1 + (g2 - g1) * w;
    }
  }

  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = seg[i] * linearFromDb(gainDb[i]);
  }
  return out;
}

/**
 * Zero-phase broadcast vocal rider: gently lifts quiet paragraph/clause openings and
 * post-onset sags while leaving silence valleys, room-tone, and sentence-end decay untouched.
 */
export function vocalRide(
  x,
  sampleRate,
  targetLufs,
  {
    rmsWinMs = 300,
    gateWinMs = 40,
    smoothMs = 180,
    deadbandDb = 1.2,
    slope = 0.62,
    maxCutDb = -3.5,
    maxBoostDb = 5.5,
    tailTaperMs = 160,
  } = {}
) {
  const n = x.length;
  if (n === 0) return new Float64Array(0);

  const kw = kWeightSignal(x, sampleRate);
  const kwPrefix = new Float64Array(n + 1);
  const rawPrefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    kwPrefix[i + 1] = kwPrefix[i] + kw[i] * kw[i];
    rawPrefix[i + 1] = rawPrefix[i] + x[i] * x[i];
  }

  const rmsHalf = Math.max(1, Math.floor((sampleRate * rmsWinMs) / 2000));
  const gateHalf = Math.max(1, Math.floor((sampleRate * gateWinMs) / 2000));
  const gateFloorDb = targetLufs - 20.0;
  const gateFullDb = targetLufs - 11.0;
  const tailSamples = Math.max(1, Math.floor((sampleRate * tailTaperMs) / 1000));

  const desiredDb = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const glo = Math.max(0, i - gateHalf);
    const ghi = Math.min(n, i + gateHalf + 1);
    const gateRms = Math.sqrt((rawPrefix[ghi] - rawPrefix[glo]) / Math.max(1, ghi - glo));
    if (gateRms < MIN_AUDIBLE_RMS) continue;
    const gateDb = dbFromLinear(gateRms);
    if (gateDb <= gateFloorDb) continue;

    let wVoice = 1.0;
    if (gateDb < gateFullDb) {
      const t = (gateDb - gateFloorDb) / Math.max(1e-6, gateFullDb - gateFloorDb);
      wVoice = 0.5 * (1 - Math.cos(Math.PI * t));
    }

    const rlo = Math.max(0, i - rmsHalf);
    const rhi = Math.min(n, i + rmsHalf + 1);
    const kwRms = Math.sqrt((kwPrefix[rhi] - kwPrefix[rlo]) / Math.max(1, rhi - rlo));
    const localLufs = -0.691 + 20 * Math.log10(Math.max(1e-9, kwRms));

    const diff = targetLufs - localLufs;
    if (Math.abs(diff) <= deadbandDb) continue;

    let g = Math.sign(diff) * (Math.abs(diff) - deadbandDb) * slope;
    g = clamp(g, maxCutDb, maxBoostDb);
    if (g > 0) {
      const distEnd = n - 1 - i;
      const wTail = distEnd < tailSamples ? 0.35 + 0.65 * (distEnd / tailSamples) : 1.0;
      desiredDb[i] = g * wVoice * wTail;
    } else {
      desiredDb[i] = g * wVoice;
    }
  }

  // Two-pass centered moving average (zero-phase triangular smoothing) to prevent pumping
  const smoothWin = Math.max(1, Math.floor((sampleRate * smoothMs) / 1000));
  const smoothHalf = Math.floor(smoothWin / 2);
  let cur = desiredDb;
  const bufPrefix = new Float64Array(n + 1);
  for (let pass = 0; pass < 2; pass += 1) {
    bufPrefix[0] = 0;
    for (let i = 0; i < n; i += 1) {
      bufPrefix[i + 1] = bufPrefix[i] + cur[i];
    }
    const next = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      const lo = Math.max(0, i - smoothHalf);
      const hi = Math.min(n, i + smoothHalf + 1);
      next[i] = (bufPrefix[hi] - bufPrefix[lo]) / Math.max(1, hi - lo);
    }
    cur = next;
  }

  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = x[i] * linearFromDb(cur[i]);
  }
  return out;
}

/**
 * Broadcast-style smooth optical RMS compressor driven by a K-weighted sidechain.
 */
export function opticalCompress(
  x,
  sampleRate,
  {
    threshDb = -17.5,
    ratio = 2.3,
    kneeDb = 6.0,
    rmsWinMs = 65,
    attackMs = 28,
    releaseMs = 220,
  } = {}
) {
  const n = x.length;
  if (n === 0) return new Float64Array(0);

  const kw = kWeightSignal(x, sampleRate);
  const win = Math.max(1, Math.floor((sampleRate * rmsWinMs) / 1000));
  const half = Math.floor(win / 2);

  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    prefix[i + 1] = prefix[i] + kw[i] * kw[i];
  }

  const atkCoef = Math.exp(-1 / Math.max(1, (sampleRate * attackMs) / 1000));
  const relCoef = Math.exp(-1 / Math.max(1, (sampleRate * releaseMs) / 1000));
  const halfKnee = kneeDb / 2;

  const out = new Float64Array(n);
  let envGrDb = 0;

  for (let i = 0; i < n; i += 1) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(n, i + half + 1);
    const rmsVal = Math.sqrt((prefix[hi] - prefix[lo]) / Math.max(1, hi - lo));
    const levelDb = -0.691 + 20 * Math.log10(Math.max(1e-9, rmsVal));

    let targetGrDb = 0;
    const over = levelDb - threshDb;
    if (over >= halfKnee) {
      targetGrDb = -over * (1 - 1 / ratio);
    } else if (over > -halfKnee) {
      const t = over + halfKnee;
      targetGrDb = -((1 - 1 / ratio) * t * t) / (2 * kneeDb);
    }

    if (targetGrDb < envGrDb) {
      envGrDb = atkCoef * envGrDb + (1 - atkCoef) * targetGrDb;
    } else {
      envGrDb = relCoef * envGrDb + (1 - relCoef) * targetGrDb;
    }
    out[i] = x[i] * linearFromDb(envGrDb);
  }

  return out;
}

/**
 * Transparent lookahead brickwall peak limiter (zero harmonic clipping distortion).
 * Uses O(n) sliding-window minimum + forward release smoothing + causal lookahead
 * moving average so every sample obeys |x[i] * g[i]| <= ceiling with smooth ramp attack.
 */
export function lookaheadLimit(x, sampleRate, ceilingLinear, lookaheadMs = 5, releaseMs = 65) {
  const n = x.length;
  if (n === 0) return new Float64Array(0);
  const ceiling = Math.max(0.05, Math.min(1.0, ceilingLinear));
  const la = Math.max(1, Math.floor((sampleRate * lookaheadMs) / 1000));

  const reqGain = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = Math.abs(x[i]);
    reqGain[i] = a > ceiling ? ceiling / a : 1.0;
  }

  // O(n) monotonic deque for sliding-window minimum over [i, min(n-1, i+la)]
  const winMin = new Float64Array(n);
  const dq = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = n - 1; i >= 0; i -= 1) {
    while (tail > head && reqGain[dq[tail - 1]] >= reqGain[i]) tail -= 1;
    dq[tail] = i;
    tail += 1;
    while (dq[head] > i + la) head += 1;
    winMin[i] = reqGain[dq[head]];
  }

  // Forward release envelope: strictly <= winMin[i] at every sample
  const relCoef = Math.exp(-1.0 / Math.max(1, (sampleRate * releaseMs) / 1000));
  const env = new Float64Array(n);
  let e = winMin[0];
  for (let i = 0; i < n; i += 1) {
    const target = winMin[i];
    e = target < e ? target : relCoef * e + (1 - relCoef) * target;
    env[i] = e;
  }

  // Causal la-sample moving average of env: smooth attack ramp over lookaheadMs AND strictly <= reqGain[i]
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    prefix[i + 1] = prefix[i] + env[i];
  }
  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const start = i + 1 - la;
    const windowSum = start >= 0 ? prefix[i + 1] - prefix[start] : prefix[i + 1] + env[0] * -start;
    const g = windowSum / la;
    const v = x[i] * g;
    out[i] = v > ceiling ? ceiling : v < -ceiling ? -ceiling : v;
  }

  return out;
}

/**
 * Master a single spoken sentence with 4-stage broadcast DSP while preserving exact sample count.
 */
export function masterSentenceSamples(rawSamples, sampleRate, options = {}) {
  const n = rawSamples.length;
  if (!isAudibleSlice(rawSamples, sampleRate)) {
    return Float64Array.from(rawSamples);
  }

  const targetLufs = Number.isFinite(options.targetLufs)
    ? options.targetLufs
    : DEFAULT_VOICE_MASTER_OPTIONS.targetLufs;
  const ceilingDbfs = Number.isFinite(options.ceilingDbfs)
    ? options.ceilingDbfs
    : DEFAULT_VOICE_MASTER_OPTIONS.ceilingDbfs;
  const highpassHz = Number.isFinite(options.highpassHz)
    ? options.highpassHz
    : DEFAULT_VOICE_MASTER_OPTIONS.highpassHz;
  const ceilingLinear = linearFromDb(ceilingDbfs);

  // Stage 1: DC removal + zero-phase highpass (preserves warm chest voice)
  let mean = 0;
  for (let i = 0; i < n; i += 1) mean += rawSamples[i];
  mean /= n;
  const dcFree = new Float64Array(n);
  for (let i = 0; i < n; i += 1) dcFree[i] = rawSamples[i] - mean;
  let sig = zeroPhaseHighpass(dcFree, sampleRate, highpassHz);

  // Cap effective target loudness relative to raw input so ultra-quiet clips never receive >MAX_TOTAL_BOOST_DB lift
  const rawLufs = measureRelativeGatedLufs(sig, sampleRate);
  const effectiveTargetLufs = Math.min(targetLufs, rawLufs + MAX_TOTAL_BOOST_DB);

  // Stage 2: Center every audible sub-part (1-part or multi-part splices separated by digital silence >= 28 ms)
  // around effectiveTargetLufs so Stage 3's clause clamp budget is reserved purely for intra-subpart balance.
  const subParts = findSubPartSpans(rawSamples, sampleRate);
  if (subParts.length === 1) {
    if (sliceRms(sig, 0, n) >= 0.008) {
      const g = linearFromDb(clamp(effectiveTargetLufs - rawLufs, -6.0, 8.0));
      for (let i = 0; i < n; i += 1) sig[i] *= g;
    }
  } else if (subParts.length > 1) {
    const spGains = subParts.map(([a, b]) => {
      const sub = sig.subarray(a, b);
      if (sliceRms(sub, 0, sub.length) < 0.008) return [a, b, 0];
      const l = measureRelativeGatedLufs(sub, sampleRate);
      return [a, b, clamp(effectiveTargetLufs - l, -6.0, 8.0)];
    });
    sig = applyPiecewiseSmoothGain(sig, sampleRate, spGains, 70);
  }

  // Stage 3: Gentle prosody-preserving clause leveling inside natural silence valleys only
  const allClauseGains = [];
  for (let spIdx = 0; spIdx < subParts.length; spIdx += 1) {
    const [sa, sb] = subParts[spIdx];
    const sub = sig.subarray(sa, sb);
    const clauses = findClauseSpans(sub, sampleRate, 0.055, 0.65);
    for (let ci = 0; ci < clauses.length; ci += 1) {
      const [ca, cb] = clauses[ci];
      const absA = sa + ca;
      const absB = sa + cb;
      const slice = sig.subarray(absA, absB);
      if (sliceRms(slice, 0, slice.length) < 0.012) {
        allClauseGains.push([absA, absB, 0]);
        continue;
      }
      const isLastClause = spIdx === subParts.length - 1 && ci === clauses.length - 1;
      const l = measureRelativeGatedLufs(slice, sampleRate);
      const desired = isLastClause ? effectiveTargetLufs - 0.3 : effectiveTargetLufs;
      const diff = desired - l;
      let g = 0;
      if (Math.abs(diff) > 0.6) {
        g = Math.sign(diff) * (Math.abs(diff) - 0.6) * 0.85;
      }
      allClauseGains.push([absA, absB, clamp(g, -4.5, 6.5)]);
    }
  }
  if (allClauseGains.length > 1) {
    sig = applyPiecewiseSmoothGain(sig, sampleRate, allClauseGains, 110);
  }

  // Pre-align operating point before smooth vocal riding & optical compression
  const preLufs = measureRelativeGatedLufs(sig, sampleRate);
  const preGain = linearFromDb(clamp(effectiveTargetLufs - preLufs, -6.0, 8.0));
  for (let i = 0; i < n; i += 1) sig[i] *= preGain;

  // Stage 3b: Zero-phase vocal rider evens out weak openings & intra-clause post-onset sags
  sig = vocalRide(sig, sampleRate, effectiveTargetLufs);

  // Stage 4a: Smooth K-weighted optical RMS compressor (threshold tracks effectiveTargetLufs)
  sig = opticalCompress(sig, sampleRate, {
    threshDb: effectiveTargetLufs - 1.9,
    ratio: 2.3,
    kneeDb: 6.0,
    rmsWinMs: 65,
    attackMs: 28,
    releaseMs: 220,
  });

  // Stage 4b: Closed-loop sentence LUFS lock + lookahead peak limiter
  for (let iter = 0; iter < 2; iter += 1) {
    const curLufs = measureRelativeGatedLufs(sig, sampleRate);
    const corr = linearFromDb(clamp(effectiveTargetLufs - curLufs, -5.0, 5.0));
    for (let i = 0; i < n; i += 1) sig[i] *= corr;
    sig = lookaheadLimit(sig, sampleRate, ceilingLinear, 5, 65);
  }

  // 5 ms micro edge fade to guarantee zero boundary clicks
  const edge = Math.min(Math.floor(sampleRate * 0.005), Math.floor(n / 4));
  for (let i = 0; i < edge; i += 1) {
    const w = i / edge;
    sig[i] *= w;
    sig[n - 1 - i] *= w;
  }

  return sig;
}

/**
 * Master all sentence spans in a scene mono buffer without altering total length or sentence timings.
 */
export function masterSceneSamples(samples, sampleRate, sentences = [], options = {}) {
  const out = Float32Array.from(samples);
  const list = Array.isArray(sentences) ? sentences : [];

  const validSpans = [];
  for (const sent of list) {
    const startSec = Number(sent?.start);
    const endSec = Number(sent?.end);
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec)) continue;
    const a = Math.max(0, Math.round(startSec * sampleRate));
    const b = Math.min(samples.length, Math.round(endSec * sampleRate));
    if (b <= a) continue;
    validSpans.push([a, b]);
  }
  validSpans.sort((s1, s2) => s1[0] - s2[0] || s1[1] - s2[1]);

  let processedCount = 0;
  let overlappedCount = 0;
  let beforeMinLufs = Infinity;
  let beforeMaxLufs = -Infinity;
  let afterMinLufs = Infinity;
  let afterMaxLufs = -Infinity;
  let peakLinear = 0;
  let lastEndSample = 0;

  for (const [rawA, b] of validSpans) {
    let a = rawA;
    if (a < lastEndSample) {
      overlappedCount += 1;
      a = lastEndSample;
      if (b <= a) continue;
    }

    const rawSlice = samples.subarray(a, b);
    const isAudible = isAudibleSlice(rawSlice, sampleRate);
    if (isAudible) {
      const beforeLufs = measureRelativeGatedLufs(rawSlice, sampleRate);
      if (beforeLufs < beforeMinLufs) beforeMinLufs = beforeLufs;
      if (beforeLufs > beforeMaxLufs) beforeMaxLufs = beforeLufs;
    }

    const mastered = masterSentenceSamples(rawSlice, sampleRate, options);
    for (let i = 0; i < mastered.length; i += 1) {
      const v = mastered[i];
      out[a + i] = v;
      const av = Math.abs(v);
      if (av > peakLinear) peakLinear = av;
    }

    if (isAudible) {
      const afterLufs = measureRelativeGatedLufs(mastered, sampleRate);
      if (afterLufs < afterMinLufs) afterMinLufs = afterLufs;
      if (afterLufs > afterMaxLufs) afterMaxLufs = afterLufs;
      processedCount += 1;
    }
    lastEndSample = b;
  }

  return {
    samples: out,
    stats: {
      sentenceCount: list.length,
      processedCount,
      overlappedCount,
      beforeMinLufs: Number.isFinite(beforeMinLufs) ? beforeMinLufs : null,
      beforeMaxLufs: Number.isFinite(beforeMaxLufs) ? beforeMaxLufs : null,
      afterMinLufs: Number.isFinite(afterMinLufs) ? afterMinLufs : null,
      afterMaxLufs: Number.isFinite(afterMaxLufs) ? afterMaxLufs : null,
      peakDbfs: peakLinear > 0 ? dbFromLinear(peakLinear) : -120,
    },
  };
}

/**
 * Non-destructively read a scene WAV, master its sentences, and write to a separate destination WAV.
 */
export function masterSceneWavFile(srcWavPath, dstWavPath, sentences = [], options = {}) {
  const { sampleRate, samples } = readPcm16MonoWav(srcWavPath);
  const { samples: mastered, stats } = masterSceneSamples(samples, sampleRate, sentences, options);
  writePcmWav(dstWavPath, mastered, sampleRate);
  return { sampleRate, sampleCount: mastered.length, stats };
}
