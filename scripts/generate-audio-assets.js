import fs from 'fs';
import path from 'path';

/**
 * Procedural 16-bit Mono PCM RIFF WAV Buffer Generator
 * Formats standard 44-byte RIFF/WAVE header followed by 16-bit LE PCM samples.
 * Sample rate: 22,050 Hz (compact, crisp, zero CPU decompression overhead).
 */
export function createWavBuffer(sampleRate, durationSec, sampleFn) {
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buffer = Buffer.alloc(44 + totalSamples * 2);

  // RIFF Chunk Descriptor
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + totalSamples * 2, 4);
  buffer.write('WAVE', 8);

  // fmt Subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  buffer.writeUInt16LE(1, 20);  // AudioFormat (1 = PCM)
  buffer.writeUInt16LE(1, 22);  // NumChannels (1 = Mono)
  buffer.writeUInt32LE(sampleRate, 24); // SampleRate
  buffer.writeUInt32LE(sampleRate * 2, 28); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
  buffer.writeUInt16LE(2, 32);  // BlockAlign
  buffer.writeUInt16LE(16, 34); // BitsPerSample

  // data Subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(totalSamples * 2, 40);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const rawSample = sampleFn(t, i, totalSamples);
    const clamped = Math.max(-1, Math.min(1, rawSample));
    const intSample = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7FFF);
    buffer.writeInt16LE(intSample, 44 + i * 2);
  }
  return buffer;
}

const rate = 22050;

export const SOUND_DEFINITIONS = {
  // 1. Tap: 0.05s rapid pitch sweep down from 880Hz to 440Hz
  tap: (t, i, n) => {
    const freq = 880 - (440 * (i / n));
    return Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 40) * 0.6;
  },
  // 2. Coin: 0.28s bell chime (E6 1318.5Hz + 2637Hz harmonic)
  coin: (t) => {
    return (Math.sin(2 * Math.PI * 1318.5 * t) + 0.3 * Math.sin(2 * Math.PI * 2637 * t)) * Math.exp(-t * 12) * 0.7;
  },
  // 3. Cash: 0.42s 4-tone chord (C5, E5, G5, C6) staggered by 0.07s
  cash: (t) => {
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    let sum = 0;
    freqs.forEach((f, idx) => {
      const start = idx * 0.07;
      if (t >= start) {
        const dt = t - start;
        sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 8);
      }
    });
    return sum * 0.35;
  },
  // 4. Success: 0.32s ascending arpeggio (A4, C#5, E5, A5) staggered by 0.07s
  success: (t) => {
    const freqs = [440, 554.37, 659.25, 880];
    let sum = 0;
    freqs.forEach((f, idx) => {
      const start = idx * 0.07;
      if (t >= start) {
        const dt = t - start;
        sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 9);
      }
    });
    return sum * 0.35;
  },
  // 5. Error: 0.20s warning buzz (220Hz bipolar pulse)
  error: (t) => {
    return (Math.sin(2 * Math.PI * 220 * t) > 0 ? 0.3 : -0.3) * Math.exp(-t * 6);
  },
  // 6. Bell: 0.50s temple bell chime (880Hz + 1760Hz + 2640Hz)
  bell: (t) => {
    return (
      Math.sin(2 * Math.PI * 880 * t) * 0.6 +
      Math.sin(2 * Math.PI * 1760 * t) * 0.25 +
      Math.sin(2 * Math.PI * 2640 * t) * 0.15
    ) * Math.exp(-t * 7);
  }
};

export const SOUND_DURATIONS = {
  tap: 0.05,
  coin: 0.28,
  cash: 0.42,
  success: 0.32,
  error: 0.20,
  bell: 0.50
};

export function generateAllAudioBuffers() {
  const buffers = {};
  for (const [key, fn] of Object.entries(SOUND_DEFINITIONS)) {
    buffers[key] = createWavBuffer(rate, SOUND_DURATIONS[key], fn);
  }
  return buffers;
}

export function writeAudioAssets() {
  const targetDirs = [
    path.resolve('public/audio'),
    path.resolve('mobile/assets/audio')
  ];

  const buffers = generateAllAudioBuffers();

  for (const dir of targetDirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    for (const [key, buf] of Object.entries(buffers)) {
      const wavPath = path.join(dir, `${key}.wav`);
      fs.writeFileSync(wavPath, buf);
      console.log(`Wrote ${wavPath} (${buf.length} bytes)`);
    }
  }
  console.log('All 6 audio assets generated successfully in public/audio and mobile/assets/audio.');
}

// Execute if run as script
if (process.argv[1] && (process.argv[1].endsWith('generate-audio-assets.js') || process.argv[1].includes('generate-audio-assets'))) {
  writeAudioAssets();
}
