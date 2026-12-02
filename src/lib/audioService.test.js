import { describe, it, expect, beforeEach } from 'vitest';
import audioService, {
  play,
  stop,
  preload,
  setVolume,
  mute,
  getDebugLog,
  unlock,
  unlockAudio,
  VALID_SOUND_KEYS,
  AudioService
} from './audioService';

describe('Web Audio Service Unit Tests', () => {
  beforeEach(() => {
    setVolume(1.0);
    mute(false);
  });

  it('TC-W.AU.01: Service initializes with valid defaults and contract methods', () => {
    expect(audioService).toBeDefined();
    expect(typeof play).toBe('function');
    expect(typeof stop).toBe('function');
    expect(typeof preload).toBe('function');
    expect(typeof setVolume).toBe('function');
    expect(typeof mute).toBe('function');
    expect(typeof getDebugLog).toBe('function');
    expect(typeof unlock).toBe('function');
    expect(typeof unlockAudio).toBe('function');
    expect(VALID_SOUND_KEYS).toEqual(['tap', 'coin', 'cash', 'success', 'error', 'bell']);
  });

  it('TC-W.AU.02: play() executes successfully for all 6 supported sound keys', async () => {
    for (const key of VALID_SOUND_KEYS) {
      await expect(play(key)).resolves.not.toThrow();
    }
    const log = getDebugLog();
    for (const key of VALID_SOUND_KEYS) {
      expect(log.some((entry) => entry.includes(key))).toBe(true);
    }
  });

  it('TC-W.AU.03: play() gracefully ignores unknown sound keys without throwing', async () => {
    await expect(play('invalid_sound_key')).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('Unknown soundKey'))).toBe(true);
  });

  it('TC-W.AU.04: mute() toggles mute state and suppresses sound playback', async () => {
    mute(true);
    let log = getDebugLog();
    expect(log.some((entry) => entry.includes('[MUTE] true'))).toBe(true);

    await play('tap');
    log = getDebugLog();
    expect(log.some((entry) => entry.includes('Suppressed tap (muted)'))).toBe(true);

    mute(false);
    log = getDebugLog();
    expect(log.some((entry) => entry.includes('[MUTE] false'))).toBe(true);
  });

  it('TC-W.AU.05: setVolume() clamps input between 0.0 and 1.0', () => {
    setVolume(0.42);
    expect(audioService.volume).toBeCloseTo(0.42);

    setVolume(-0.5);
    expect(audioService.volume).toBe(0);

    setVolume(1.8);
    expect(audioService.volume).toBe(1);

    setVolume('invalid');
    expect(audioService.volume).toBe(0);
  });

  it('TC-W.AU.06: stop() halts active audio without throwing', async () => {
    await play('bell');
    await expect(stop()).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('[STOP] Audio stopped'))).toBe(true);
  });

  it('TC-W.AU.07: preload() synthesizes or caches buffers for keys', async () => {
    await expect(preload(['coin', 'cash'])).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('Preloading: coin, cash'))).toBe(true);
  });

  it('TC-W.AU.08: unlock() unlocks Audio hardware and records log entry', () => {
    expect(() => unlock()).not.toThrow();
    expect(() => unlockAudio()).not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('Audio hardware unlocked') || entry.includes('INIT'))).toBe(true);
  });

  it('TC-W.AU.09: generateSoundSamples() returns valid Float32Array within range [-1, 1]', () => {
    const service = new AudioService();
    for (const key of VALID_SOUND_KEYS) {
      const samples = service.generateSoundSamples(key, 22050);
      expect(samples instanceof Float32Array).toBe(true);
      expect(samples.length).toBeGreaterThan(0);

      // Verify samples stay within [-1.0, 1.0]
      let maxVal = 0;
      let minVal = 0;
      for (let i = 0; i < samples.length; i++) {
        if (samples[i] > maxVal) maxVal = samples[i];
        if (samples[i] < minVal) minVal = samples[i];
      }
      expect(maxVal).toBeLessThanOrEqual(1.0);
      expect(minVal).toBeGreaterThanOrEqual(-1.0);
    }
  });

  it('TC-W.AU.10: getDebugLog() returns a bounded, immutable snapshot array', () => {
    const log1 = getDebugLog();
    expect(Array.isArray(log1)).toBe(true);
    log1.push('mutated_entry');

    const log2 = getDebugLog();
    expect(log2.includes('mutated_entry')).toBe(false);
  });
});
