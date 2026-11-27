import fs from 'node:fs';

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
 * Write a mono 16-bit PCM WAV file from normalized float32 samples in [-1, 1].
 */
export function writePcmWav(filePath, samplesFloat32, sampleRate = 22050) {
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
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buf);
}
