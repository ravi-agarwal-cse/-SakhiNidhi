import { describe, it, expect, vi } from 'vitest';
vi.mock('expo-av', () => import('../mocks/expo-av.mock.js'));

import * as audioEngine from '../../mobile/src/services/audio.js';

describe('Tier 1: Mobile Native Audio Engine & Contract', () => {
  it('T1.AU.01 - Preload declared sound key assets into cache', async () => {
    const keys = ['tap', 'coin', 'cash', 'success', 'error', 'bell'];
    await expect(audioEngine.preload(keys)).resolves.not.toThrow();
  });

  it('T1.AU.02 - Play sound effect successfully and record in debug log', async () => {
    await audioEngine.play('success');
    const log = audioEngine.getDebugLog();
    expect(Array.isArray(log)).toBe(true);
    expect(log.some(entry => entry.includes('success'))).toBe(true);
  });

  it('T1.AU.03 - Stop active sound playback cleanly', async () => {
    await audioEngine.play('coin');
    await expect(audioEngine.stop()).resolves.not.toThrow();
  });

  it('T1.AU.04 - Adjust playback volume and toggle mute state', async () => {
    expect(() => audioEngine.setVolume(0.8)).not.toThrow();
    expect(() => audioEngine.mute(true)).not.toThrow();
    expect(() => audioEngine.mute(false)).not.toThrow();
  });

  it('T1.AU.05 - Retrieve audio engine debug log history entries', async () => {
    await audioEngine.play('cash');
    const log = audioEngine.getDebugLog();
    expect(Array.isArray(log)).toBe(true);
    expect(log.length).toBeGreaterThan(0);
  });
});
