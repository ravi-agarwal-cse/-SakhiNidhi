import { Audio } from 'expo-av';

// Supported sound keys contract
export const VALID_SOUND_KEYS = ['tap', 'coin', 'cash', 'success', 'error', 'bell'];

// Static require() mapping ensures Metro packages audio files into standalone APK/bundle
let SOUND_ASSETS;
try {
  SOUND_ASSETS = {
    tap: require('../../assets/audio/tap.wav'),
    coin: require('../../assets/audio/coin.wav'),
    cash: require('../../assets/audio/cash.wav'),
    success: require('../../assets/audio/success.wav'),
    error: require('../../assets/audio/error.wav'),
    bell: require('../../assets/audio/bell.wav'),
  };
} catch {
  // Test/Node CJS fallback
  SOUND_ASSETS = {
    tap: 'asset://tap.wav',
    coin: 'asset://coin.wav',
    cash: 'asset://cash.wav',
    success: 'asset://success.wav',
    error: 'asset://error.wav',
    bell: 'asset://bell.wav',
  };
}

// In-memory sound cache & engine state
const soundCache = new Map();
const MAX_DEBUG_LOGS = 100;
const debugLog = [];
let currentVolume = 1.0;
let isMuted = false;
let activeSound = null;
let isAudioModeConfigured = false;

function log(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}`;
  debugLog.push(entry);
  if (debugLog.length > MAX_DEBUG_LOGS) {
    debugLog.shift();
  }
}

/**
 * Configure native iOS & Android audio session settings
 */
async function ensureAudioMode() {
  if (isAudioModeConfigured) return;
  try {
    if (Audio && typeof Audio.setAudioModeAsync === 'function') {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        staysActiveInBackground: false,
      });
      isAudioModeConfigured = true;
      log('[AudioMode] Configured: playsInSilentModeIOS=true, shouldDuckAndroid=true');
    }
  } catch (err) {
    log(`[AudioMode] Warning: Configuration failed: ${err?.message || err}`);
  }
}

/**
 * Preload sound assets into memory cache
 * @param {string[]} soundKeys
 */
export async function preload(soundKeys = VALID_SOUND_KEYS) {
  await ensureAudioMode();
  for (const key of soundKeys) {
    if (soundCache.has(key)) continue;
    const asset = SOUND_ASSETS[key];
    if (!asset) {
      log(`[Preload] Warning: Unknown sound key '${key}'`);
      continue;
    }
    try {
      const { sound } = await Audio.Sound.createAsync(
        asset,
        { shouldPlay: false, volume: isMuted ? 0 : currentVolume }
      );
      soundCache.set(key, sound);
      log(`[Preload] ${key}`);
    } catch (err) {
      log(`[Preload] Error loading '${key}': ${err?.message || err}`);
    }
  }
}

/**
 * Play a sound effect by key
 * @param {'tap' | 'coin' | 'cash' | 'success' | 'error' | 'bell'} soundKey
 */
export async function play(soundKey) {
  if (!VALID_SOUND_KEYS.includes(soundKey)) {
    log(`[Warn] Unknown sound: ${soundKey}`);
    return;
  }

  await ensureAudioMode();

  try {
    let sound = soundCache.get(soundKey);
    if (!sound) {
      const asset = SOUND_ASSETS[soundKey];
      if (!asset) {
        log(`[Play] Missing asset for '${soundKey}'`);
        return;
      }
      const res = await Audio.Sound.createAsync(
        asset,
        { shouldPlay: false, volume: isMuted ? 0 : currentVolume }
      );
      sound = res.sound;
      soundCache.set(soundKey, sound);
    }

    activeSound = sound;

    // Reset playback position if supported by native runtime/mock
    if (typeof sound.setPositionAsync === 'function') {
      try {
        await sound.setPositionAsync(0);
      } catch {}
    }

    // Apply current volume
    if (typeof sound.setVolumeAsync === 'function') {
      try {
        await sound.setVolumeAsync(isMuted ? 0 : currentVolume);
      } catch {}
    }

    // Trigger playback
    if (typeof sound.playAsync === 'function') {
      await sound.playAsync();
    }

    log(`[Play] ${soundKey}`);
  } catch (err) {
    log(`[Play] Error playing '${soundKey}': ${err?.message || err}`);
  }
}

/**
 * Stop active sound playback cleanly
 */
export async function stop() {
  try {
    if (activeSound && typeof activeSound.stopAsync === 'function') {
      await activeSound.stopAsync();
      log('[Stop] Active audio stopped');
    }
  } catch (err) {
    log(`[Stop] Error stopping audio: ${err?.message || err}`);
  }
}

/**
 * Set master playback volume (0.0 to 1.0)
 * @param {number} volume
 */
export function setVolume(volume) {
  currentVolume = Math.max(0, Math.min(1, Number(volume) || 0));
  log(`[Volume] Set to ${currentVolume}`);
  if (activeSound && !isMuted && typeof activeSound.setVolumeAsync === 'function') {
    activeSound.setVolumeAsync(currentVolume).catch((err) => {
      log(`[Volume] Error: ${err?.message || err}`);
    });
  }
}

/**
 * Toggle audio mute state
 * @param {boolean} muted
 */
export function mute(muted) {
  isMuted = Boolean(muted);
  log(`[Mute] ${isMuted}`);
  if (activeSound && typeof activeSound.setVolumeAsync === 'function') {
    activeSound.setVolumeAsync(isMuted ? 0 : currentVolume).catch((err) => {
      log(`[Mute] Error: ${err?.message || err}`);
    });
  }
}

/**
 * Retrieve debug log history
 * @returns {string[]}
 */
export function getDebugLog() {
  return [...debugLog];
}

/**
 * Unload all cached sounds from memory (for app teardown)
 */
export async function unloadAll() {
  for (const sound of soundCache.values()) {
    try {
      if (typeof sound.unloadAsync === 'function') {
        await sound.unloadAsync();
      }
    } catch {}
  }
  soundCache.clear();
  activeSound = null;
  log('[Unload] All sounds unloaded');
}

export default {
  play,
  stop,
  preload,
  setVolume,
  mute,
  getDebugLog,
  unloadAll,
  VALID_SOUND_KEYS,
};
