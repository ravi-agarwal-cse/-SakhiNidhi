// In-memory mock for expo-av native audio engine
import { vi } from 'vitest';

export class Sound {
  constructor() {
    this._volume = 1.0;
    this._isLoaded = false;
    this._isPlaying = false;
  }

  async loadAsync(source, initialStatus = {}, _downloadFirst = true) {
    this._isLoaded = true;
    if (initialStatus.volume !== undefined) {
      this._volume = initialStatus.volume;
    }
    return Promise.resolve({ isLoaded: true });
  }

  async unloadAsync() {
    this._isLoaded = false;
    this._isPlaying = false;
    return Promise.resolve({ isLoaded: false });
  }

  async playAsync() {
    if (!this._isLoaded) {
      throw new Error('Cannot complete operation because sound is not loaded');
    }
    this._isPlaying = true;
    return Promise.resolve({ isPlaying: true });
  }

  async setPositionAsync(millis) {
    if (!this._isLoaded) {
      throw new Error('Cannot complete operation because sound is not loaded');
    }
    return Promise.resolve({ positionMillis: millis });
  }

  async stopAsync() {
    this._isPlaying = false;
    return Promise.resolve({ isPlaying: false });
  }

  async setVolumeAsync(volume) {
    this._volume = Math.max(0, Math.min(1, volume));
    return Promise.resolve();
  }

  async getStatusAsync() {
    return Promise.resolve({
      isLoaded: this._isLoaded,
      isPlaying: this._isPlaying,
      volume: this._volume
    });
  }

  static async createAsync(source, initialStatus = {}) {
    const sound = new Sound();
    await sound.loadAsync(source, initialStatus);
    return {
      sound,
      status: { isLoaded: true, isPlaying: false }
    };
  }
}

export const Audio = {
  Sound,
  setAudioModeAsync: vi.fn().mockImplementation(async (options) => {
    return Promise.resolve({ success: true, ...options });
  })
};

export default {
  Audio,
  Sound
};
