/**
 * SakhiNidhi Unified Web Audio Service
 * Conforms to Cross-Platform Audio Service Contract:
 * - play(soundKey: 'tap' | 'coin' | 'cash' | 'success' | 'error' | 'bell'): Promise<void>
 * - stop(): Promise<void>
 * - preload(soundKeys: string[]): Promise<void>
 * - setVolume(volume: number): void (clamped 0.0 to 1.0)
 * - mute(muted: boolean): void
 * - getDebugLog(): string[]
 * - unlock(): void
 */

export const VALID_SOUND_KEYS = ['tap', 'coin', 'cash', 'success', 'error', 'bell'];

export class AudioService {
  constructor() {
    this.volume = 1.0;
    this.isMuted = false;
    this.debugLog = [];
    this.maxLogEntries = 100;
    this.audioCtx = null;
    this.masterGain = null;
    this.activeSources = new Set();
    this.activeAudioElements = new Set();
    this.bufferCache = new Map();
    this.isUnlocked = false;

    this.log('INIT', 'AudioService initialized');
    this.setupGestureUnlock();
  }

  log(tag, message) {
    const entry = `[${new Date().toISOString()}] [${tag}] ${message}`;
    this.debugLog.push(entry);
    if (this.debugLog.length > this.maxLogEntries) {
      this.debugLog.shift();
    }
  }

  getDebugLog() {
    return [...this.debugLog];
  }

  getAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioContextClass();
        this.masterGain = typeof this.audioCtx.createGain === 'function' ? this.audioCtx.createGain() : null;
        if (this.masterGain && this.audioCtx.destination) {
          if (typeof this.masterGain.connect === 'function') {
            this.masterGain.connect(this.audioCtx.destination);
          }
          if (this.masterGain.gain && typeof this.masterGain.gain.setValueAtTime === 'function') {
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.audioCtx.currentTime || 0);
          }
        }
      }
      if (this.audioCtx.state === 'suspended' && typeof this.audioCtx.resume === 'function') {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    } catch (err) {
      this.log('WARN', `AudioContext error: ${err?.message || err}`);
      return null;
    }
  }

  setupGestureUnlock() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const unlockEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
    const handleGesture = () => {
      this.unlock();
      if (this.isUnlocked) {
        unlockEvents.forEach((evt) => {
          try {
            window.removeEventListener(evt, handleGesture, { capture: true });
          } catch {}
        });
      }
    };
    unlockEvents.forEach((evt) => {
      try {
        window.addEventListener(evt, handleGesture, { capture: true, passive: true });
      } catch {}
    });
  }

  unlock() {
    if (this.isUnlocked) return;
    try {
      const ctx = this.getAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
        if (typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
          const buffer = ctx.createBuffer(1, 1, 22050);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const target = this.masterGain || ctx.destination;
          if (target && typeof source.connect === 'function') {
            source.connect(target);
          }
          if (typeof source.start === 'function') {
            source.start(0);
          }
        }
        this.isUnlocked = true;
        this.log('UNLOCK', 'Audio hardware unlocked');
      }
    } catch (err) {
      this.log('WARN', `Unlock notice: ${err?.message || err}`);
    }
  }

  setVolume(vol) {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    this.volume = clamped;
    this.log('VOLUME', `Set to ${clamped}`);

    if (this.masterGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime || 0;
        if (this.masterGain.gain && typeof this.masterGain.gain.setValueAtTime === 'function') {
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : clamped, now);
        }
      } catch {}
    }
  }

  mute(muted) {
    this.isMuted = Boolean(muted);
    this.log('MUTE', `${this.isMuted}`);

    if (this.masterGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime || 0;
        if (this.masterGain.gain && typeof this.masterGain.gain.setValueAtTime === 'function') {
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, now);
        }
      } catch {}
    }
  }

  /**
   * Procedural synthesis engine for all 6 sound keys.
   * Ensures 100% offline playback without network or file asset dependencies.
   */
  generateSoundSamples(soundKey, sampleRate = 22050) {
    switch (soundKey) {
      case 'tap': {
        const len = Math.floor(sampleRate * 0.05);
        const samples = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          const freq = 880 - (440 * (i / len));
          samples[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 40) * 0.6;
        }
        return samples;
      }
      case 'coin': {
        const len = Math.floor(sampleRate * 0.28);
        const samples = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          samples[i] = (Math.sin(2 * Math.PI * 1318.5 * t) + 0.3 * Math.sin(2 * Math.PI * 2637 * t)) * Math.exp(-t * 12) * 0.7;
        }
        return samples;
      }
      case 'cash': {
        const len = Math.floor(sampleRate * 0.42);
        const samples = new Float32Array(len);
        const freqs = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          let sum = 0;
          freqs.forEach((f, idx) => {
            const start = idx * 0.07;
            if (t >= start) {
              const dt = t - start;
              sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 8);
            }
          });
          samples[i] = sum * 0.35;
        }
        return samples;
      }
      case 'success': {
        const len = Math.floor(sampleRate * 0.32);
        const samples = new Float32Array(len);
        const freqs = [440, 554.37, 659.25, 880];
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          let sum = 0;
          freqs.forEach((f, idx) => {
            const start = idx * 0.07;
            if (t >= start) {
              const dt = t - start;
              sum += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 9);
            }
          });
          samples[i] = sum * 0.35;
        }
        return samples;
      }
      case 'error': {
        const len = Math.floor(sampleRate * 0.20);
        const samples = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          samples[i] = (Math.sin(2 * Math.PI * 220 * t) > 0 ? 0.3 : -0.3) * Math.exp(-t * 6);
        }
        return samples;
      }
      case 'bell': {
        const len = Math.floor(sampleRate * 0.50);
        const samples = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          const t = i / sampleRate;
          const bell = (
            Math.sin(2 * Math.PI * 880 * t) * 0.6 +
            Math.sin(2 * Math.PI * 1760 * t) * 0.25 +
            Math.sin(2 * Math.PI * 2640 * t) * 0.15
          ) * Math.exp(-t * 7);
          samples[i] = bell;
        }
        return samples;
      }
      default:
        return new Float32Array(100);
    }
  }

  createSynthesizedBuffer(ctx, soundKey) {
    if (!ctx || typeof ctx.createBuffer !== 'function') return null;
    const rate = 22050;
    const samples = this.generateSoundSamples(soundKey, rate);
    const buffer = ctx.createBuffer(1, samples.length, rate);
    if (buffer && typeof buffer.getChannelData === 'function') {
      const channel = buffer.getChannelData(0);
      if (channel && typeof channel.set === 'function') {
        channel.set(samples);
      }
    }
    return buffer;
  }

  async preload(soundKeys = VALID_SOUND_KEYS) {
    this.log('PRELOAD', `Preloading: ${soundKeys.join(', ')}`);
    this.unlock();
    const ctx = this.getAudioContext();

    await Promise.all(
      soundKeys.map(async (key) => {
        if (!VALID_SOUND_KEYS.includes(key)) return;
        if (this.bufferCache.has(key)) return;

        // Try pre-loading audio asset if fetch and decodeAudioData are available
        if (
          typeof window !== 'undefined' &&
          typeof window.fetch === 'function' &&
          ctx &&
          typeof ctx.decodeAudioData === 'function'
        ) {
          try {
            const res = await window.fetch(`/audio/${key}.wav`);
            if (res.ok) {
              const arrayBuf = await res.arrayBuffer();
              const decoded = await ctx.decodeAudioData(arrayBuf);
              if (decoded) {
                this.bufferCache.set(key, decoded);
                this.log('PRELOAD', `Loaded asset for ${key}`);
                return;
              }
            }
          } catch {
            // Fetch/decode failed, fallback to synthesis
          }
        }

        // Procedural synthesis fallback
        if (ctx) {
          const synthBuffer = this.createSynthesizedBuffer(ctx, key);
          if (synthBuffer) {
            this.bufferCache.set(key, synthBuffer);
            this.log('PRELOAD', `Synthesized buffer for ${key}`);
          }
        }
      })
    );
  }

  async play(soundKey) {
    if (!VALID_SOUND_KEYS.includes(soundKey)) {
      this.log('WARN', `Unknown soundKey: ${soundKey}`);
      return;
    }

    if (this.isMuted || this.volume === 0) {
      this.log('MUTE', `Suppressed ${soundKey} (muted)`);
      return;
    }

    this.log('PLAY', `${soundKey}`);
    const ctx = this.getAudioContext();

    // 1. Web Audio API with AudioBufferSourceNode
    if (ctx && typeof ctx.createBufferSource === 'function') {
      try {
        let buffer = this.bufferCache.get(soundKey);
        if (!buffer) {
          buffer = this.createSynthesizedBuffer(ctx, soundKey);
          if (buffer) this.bufferCache.set(soundKey, buffer);
        }

        if (buffer) {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const targetNode = this.masterGain || ctx.destination;
          if (targetNode && typeof source.connect === 'function') {
            source.connect(targetNode);
          }

          this.activeSources.add(source);
          if (typeof source.onended !== 'undefined') {
            source.onended = () => this.activeSources.delete(source);
          }
          if (typeof source.start === 'function') {
            source.start(0);
          }
          return;
        }
      } catch (err) {
        this.log('WARN', `Buffer playback failed for ${soundKey}: ${err?.message || err}`);
      }
    }

    // 2. HTML5 Audio Element Fallback
    if (typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(`/audio/${soundKey}.wav`);
        audio.volume = this.isMuted ? 0 : this.volume;
        this.activeAudioElements.add(audio);
        audio.onended = () => this.activeAudioElements.delete(audio);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((e) => {
            this.log('WARN', `Audio element error: ${e?.message || e}`);
          });
        }
      } catch (err) {
        this.log('WARN', `HTML5 Audio failed: ${err?.message || err}`);
      }
    }
  }

  async stop() {
    this.log('STOP', 'Audio stopped');

    // Stop Web Audio buffer sources
    this.activeSources.forEach((source) => {
      try {
        if (typeof source.stop === 'function') source.stop();
      } catch {}
    });
    this.activeSources.clear();

    // Stop HTML5 Audio elements
    this.activeAudioElements.forEach((audio) => {
      try {
        if (typeof audio.pause === 'function') audio.pause();
        audio.currentTime = 0;
      } catch {}
    });
    this.activeAudioElements.clear();
  }
}

export const audioService = new AudioService();
audioService.VALID_SOUND_KEYS = VALID_SOUND_KEYS;

export const play = (key) => audioService.play(key);
export const stop = () => audioService.stop();
export const preload = (keys) => audioService.preload(keys);
export const setVolume = (vol) => audioService.setVolume(vol);
export const mute = (m) => audioService.mute(m);
export const getDebugLog = () => audioService.getDebugLog();
export const unlock = () => audioService.unlock();
export const unlockAudio = () => audioService.unlock();

export default audioService;
