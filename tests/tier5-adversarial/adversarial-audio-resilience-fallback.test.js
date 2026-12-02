import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('expo-av', () => import('../mocks/expo-av.mock.js'));

import { AudioService, VALID_SOUND_KEYS } from '../../src/lib/audioService.js';
import * as mobileAudio from '../../mobile/src/services/audio.js';
import { Audio as ExpoAvAudio } from 'expo-av';

describe('Tier 5 Adversarial: Audio Resilience, Fallback & Error Logging', () => {
  describe('Web Audio Autoplay & Procedural Synthesis Fallbacks', () => {
    let service;

    beforeEach(() => {
      service = new AudioService();
      vi.restoreAllMocks();
    });

    it('T5.AU.01 - Procedural synthesis generates non-empty audio samples for all 6 sound keys without asset dependency', () => {
      VALID_SOUND_KEYS.forEach(key => {
        const samples = service.generateSoundSamples(key, 22050);
        expect(samples).toBeInstanceOf(Float32Array);
        expect(samples.length).toBeGreaterThan(0);

        // Verify there is actual acoustic amplitude (not all silence/zeros)
        let hasNonZeroSample = false;
        for (let i = 0; i < samples.length; i++) {
          if (Math.abs(samples[i]) > 0.001) {
            hasNonZeroSample = true;
            break;
          }
        }
        expect(hasNonZeroSample).toBe(true);
      });
    });

    it('T5.AU.02 - Preload falls back to procedural buffer when network fetch for .wav asset fails (HTTP 404/500)', async () => {
      // Mock window.fetch failing
      const originalFetch = window.fetch;
      window.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      });

      try {
        await service.preload(['coin', 'bell']);
        // Buffer cache should contain synthesized buffers despite asset 404
        expect(service.bufferCache.has('coin')).toBe(true);
        expect(service.bufferCache.has('bell')).toBe(true);

        const log = service.getDebugLog();
        expect(log.some(e => e.includes('Synthesized buffer for coin'))).toBe(true);
      } finally {
        window.fetch = originalFetch;
      }
    });

    it('T5.AU.03 - Autoplay policy block (suspended context resume rejection) does not crash play()', async () => {
      // Mock AudioContext where resume() rejects with NotAllowedError (simulating browser autoplay policy)
      const mockCtx = service.getAudioContext();
      if (mockCtx) {
        mockCtx.state = 'suspended';
        mockCtx.resume = vi.fn().mockRejectedValue(new Error('NotAllowedError: play() failed because user did not interact with document'));
      }

      // play() should never throw an unhandled promise rejection
      await expect(service.play('tap')).resolves.not.toThrow();

      // Ensure error was handled without terminating caller
      const log = service.getDebugLog();
      expect(log.some(e => e.includes('PLAY'))).toBe(true);
    });

    it('T5.AU.04 - Unrecognized sound keys trigger warning log without throwing', async () => {
      await expect(service.play('invalid_sound_key_xyz')).resolves.not.toThrow();
      const log = service.getDebugLog();
      expect(log.some(e => e.includes('Unknown soundKey'))).toBe(true);
    });

    it('T5.AU.05 - Debug log caps at maxLogEntries (100) preventing unbounded memory growth under rapid firing', () => {
      for (let i = 0; i < 250; i++) {
        service.log('TEST', `Rapid audio log entry ${i}`);
      }
      const log = service.getDebugLog();
      expect(log.length).toBe(100);
      expect(log[log.length - 1]).toContain('Rapid audio log entry 249');
    });
  });

  describe('Mobile expo-av Failure Handling & Error Logging', () => {
    it('T5.AU.06 - Native createAsync failure logs error and does not throw', async () => {
      // Force Sound.createAsync to throw
      const originalCreate = ExpoAvAudio.Sound.createAsync;
      ExpoAvAudio.Sound.createAsync = vi.fn().mockRejectedValue(new Error('HardwareAudioCodecError: Device audio session failed'));

      try {
        await expect(mobileAudio.play('cash')).resolves.not.toThrow();
        const debugLogs = mobileAudio.getDebugLog();
        expect(debugLogs.some(e => e.includes('Error playing') || e.includes('HardwareAudioCodecError'))).toBe(true);
      } finally {
        ExpoAvAudio.Sound.createAsync = originalCreate;
      }
    });

    it('T5.AU.07 - Native setAudioModeAsync failure is logged as warning without crashing playback', async () => {
      const originalSetMode = ExpoAvAudio.setAudioModeAsync;
      ExpoAvAudio.setAudioModeAsync = vi.fn().mockRejectedValue(new Error('PermissionDenied: Audio focus rejected'));

      try {
        // Preload triggers ensureAudioMode
        await expect(mobileAudio.preload(['tap'])).resolves.not.toThrow();
        const logs = mobileAudio.getDebugLog();
        expect(logs.some(e => e.includes('AudioMode') || e.includes('Warning'))).toBe(true);
      } finally {
        ExpoAvAudio.setAudioModeAsync = originalSetMode;
      }
    });

    it('T5.AU.08 - stop() and unloadAll() handle uninitialized sound states safely', async () => {
      await expect(mobileAudio.stop()).resolves.not.toThrow();
      await expect(mobileAudio.unloadAll()).resolves.not.toThrow();
      const logs = mobileAudio.getDebugLog();
      expect(logs.some(e => e.includes('All sounds unloaded'))).toBe(true);
    });
  });
});
