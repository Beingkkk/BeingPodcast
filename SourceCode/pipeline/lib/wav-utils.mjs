import fs from 'node:fs';
import path from 'node:path';

/**
 * Parse a RIFF/WAV file header and return its exact audio duration in seconds.
 */
export function readWavDurationSec(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 44) {
    throw new Error(`WAV 文件过小：${filePath}`);
  }
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`非标准 RIFF/WAVE 文件：${filePath}`);
  }

  let byteRate = 0;
  let dataBytes = 0;
  let offset = 12;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && chunkSize >= 16 && bodyStart + 16 <= buf.length) {
      byteRate = buf.readUInt32LE(bodyStart + 8);
    } else if (chunkId === 'data') {
      dataBytes = chunkSize;
      break;
    }

    // RIFF chunks are word-aligned (padded to even byte count)
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (byteRate <= 0 || dataBytes <= 0) {
    throw new Error(`无法读取 WAV 采样率或数据长度：${filePath}`);
  }
  return dataBytes / byteRate;
}

/**
 * Decode a 16-bit PCM RIFF/WAVE file into normalized mono Float32Array samples in [-1, 1].
 * Multi-channel inputs are downmixed to mono by channel averaging.
 */
export function readPcm16MonoWav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 44) {
    throw new Error(`WAV 文件过小：${filePath}`);
  }
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`非标准 RIFF/WAVE 文件：${filePath}`);
  }

  let hasFmt = false;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataBytes = 0;
  let offset = 12;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && chunkSize >= 16 && bodyStart + 16 <= buf.length) {
      hasFmt = true;
      audioFormat = buf.readUInt16LE(bodyStart);
      numChannels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === 'data' && dataOffset < 0) {
      dataOffset = bodyStart;
      dataBytes = Math.min(chunkSize, Math.max(0, buf.length - bodyStart));
    }

    if (hasFmt && dataOffset >= 0) {
      break;
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || numChannels < 1 || sampleRate <= 0) {
    throw new Error(
      `仅支持 16-bit PCM WAV（format=${audioFormat}, bits=${bitsPerSample}, ch=${numChannels}, sr=${sampleRate}）：${filePath}`
    );
  }
  if (dataOffset < 0 || dataBytes <= 0) {
    throw new Error(`WAV 缺少有效 data 块：${filePath}`);
  }

  const bytesPerFrame = numChannels * 2;
  const frameCount = Math.floor(dataBytes / bytesPerFrame);
  const samples = new Float32Array(frameCount);

  if (numChannels === 1) {
    for (let i = 0; i < frameCount; i += 1) {
      samples[i] = buf.readInt16LE(dataOffset + i * 2) / 32768;
    }
  } else {
    for (let i = 0; i < frameCount; i += 1) {
      let sum = 0;
      const framePos = dataOffset + i * bytesPerFrame;
      for (let ch = 0; ch < numChannels; ch += 1) {
        sum += buf.readInt16LE(framePos + ch * 2) / 32768;
      }
      samples[i] = sum / numChannels;
    }
  }

  return { sampleRate, numChannels, samples };
}

/**
 * Write a mono 16-bit PCM WAV file from normalized float samples in [-1, 1].
 */
export function writePcmWav(filePath, samplesFloat32, sampleRate = 22050) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const dataSize = samplesFloat32.length * blockAlign;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samplesFloat32.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samplesFloat32[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, int16)), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buf);
}
