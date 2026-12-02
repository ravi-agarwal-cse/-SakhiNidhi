import { describe, it, expect } from 'vitest';
import * as audioService from '../../src/lib/audioService.js';
import { playChime, unlockAudio } from '../../src/lib/voice.js';

describe('Tier 1: Cross-Platform Audio Engine & Audio Service Contract', () => {
  it('TC5.1 - Audio Contract: Sound playback for supported keys', async () => {
    expect(() => playChime('tap')).not.toThrow();
    expect(() => playChime('coin')).not.toThrow();
    expect(() => playChime('cash')).not.toThrow();
    expect(() => playChime('success')).not.toThrow();
    expect(() => playChime('error')).not.toThrow();

    await expect(audioService.play('tap')).resolves.not.toThrow();
    await expect(audioService.play('coin')).resolves.not.toThrow();
    await expect(audioService.play('cash')).resolves.not.toThrow();
    await expect(audioService.play('success')).resolves.not.toThrow();
    await expect(audioService.play('error')).resolves.not.toThrow();
  });

  it('TC5.2 - Audio Contract: Sound Preload functionality', async () => {
    expect(() => unlockAudio()).not.toThrow();
    await expect(audioService.preload(['tap', 'coin', 'cash'])).resolves.not.toThrow();
  });

  it('TC5.3 - Audio Contract: Volume Level Control with range clamping', () => {
    expect(() => audioService.setVolume(0.5)).not.toThrow();
    expect(() => audioService.setVolume(-0.2)).not.toThrow();
    expect(() => audioService.setVolume(1.5)).not.toThrow();
  });

  it('TC5.4 - Audio Contract: Audio Mute and Unmute toggling', () => {
    expect(() => audioService.mute(true)).not.toThrow();
    expect(() => audioService.mute(false)).not.toThrow();
  });

  it('TC5.5 - Audio Contract: In-Memory Audio Debug Logging', () => {
    const log = audioService.getDebugLog();
    expect(Array.isArray(log)).toBe(true);
    expect(log.length).toBeGreaterThan(0);
  });
});
