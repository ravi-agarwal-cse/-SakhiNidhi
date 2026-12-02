import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('expo-av', () => import('../../../tests/mocks/expo-av.mock.js'));

import audioEngine, {
  play,
  stop,
  preload,
  setVolume,
  mute,
  getDebugLog,
  unloadAll,
  VALID_SOUND_KEYS
} from './audio';

describe('Mobile Audio Service Unit Tests', () => {
  beforeEach(async () => {
    setVolume(1.0);
    mute(false);
  });

  it('TC-M.AU.01: Exports conform strictly to audio service contract', () => {
    expect(audioEngine).toBeDefined();
    expect(typeof play).toBe('function');
    expect(typeof stop).toBe('function');
    expect(typeof preload).toBe('function');
    expect(typeof setVolume).toBe('function');
    expect(typeof mute).toBe('function');
    expect(typeof getDebugLog).toBe('function');
    expect(typeof unloadAll).toBe('function');
    expect(VALID_SOUND_KEYS).toEqual(['tap', 'coin', 'cash', 'success', 'error', 'bell']);
  });

  it('TC-M.AU.02: preload() loads declared sound keys into cache', async () => {
    await expect(preload(['tap', 'coin', 'cash', 'success', 'error', 'bell'])).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('Preload'))).toBe(true);
  });

  it('TC-M.AU.03: play() triggers playback and appends entry to debugLog', async () => {
    await expect(play('success')).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Play] success'))).toBe(true);
  });

  it('TC-M.AU.04: play() handles invalid sound keys gracefully without throwing', async () => {
    await expect(play('non_existent_chime')).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Warn] Unknown sound: non_existent_chime'))).toBe(true);
  });

  it('TC-M.AU.05: stop() terminates active audio playback safely', async () => {
    await play('coin');
    await expect(stop()).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Stop] Active audio stopped'))).toBe(true);
  });

  it('TC-M.AU.06: setVolume() clamps input between 0.0 and 1.0', () => {
    setVolume(0.75);
    let log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Volume] Set to 0.75'))).toBe(true);

    setVolume(-0.8);
    log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Volume] Set to 0'))).toBe(true);

    setVolume(2.5);
    log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Volume] Set to 1'))).toBe(true);
  });

  it('TC-M.AU.07: mute() toggles mute status and updates active sound volume', () => {
    mute(true);
    let log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Mute] true'))).toBe(true);

    mute(false);
    log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Mute] false'))).toBe(true);
  });

  it('TC-M.AU.08: getDebugLog() provides an immutable snapshot of recent actions', () => {
    const history = getDebugLog();
    expect(Array.isArray(history)).toBe(true);
    expect(history.length).toBeGreaterThan(0);

    history.push('external_injection');
    const freshHistory = getDebugLog();
    expect(freshHistory.includes('external_injection')).toBe(false);
  });

  it('TC-M.AU.09: unloadAll() unloads cached audio instances cleanly', async () => {
    await preload(['tap', 'coin']);
    await expect(unloadAll()).resolves.not.toThrow();
    const log = getDebugLog();
    expect(log.some((entry) => entry.includes('[Unload] All sounds unloaded'))).toBe(true);
  });
});
