import { unlockAudio, playChime } from './voice';

/**
 * Request device permissions for Microphone and Camera, and warm up Speaker/AudioContext.
 * Solves audio playback and hardware capture blocks across Android mobile devices.
 */
export async function requestDevicePermissions() {
  unlockAudio();
  if (typeof window === 'undefined') return { success: false };

  let audioOk = false;
  let videoOk = false;

  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        stream.getTracks().forEach(t => t.stop());
        audioOk = true;
        videoOk = true;
      } catch {
        // Fallback: try audio and video individually
        try {
          const aStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          aStream.getTracks().forEach(t => t.stop());
          audioOk = true;
        } catch {}
        try {
          const vStream = await navigator.mediaDevices.getUserMedia({ video: true });
          vStream.getTracks().forEach(t => t.stop());
          videoOk = true;
        } catch {}
      }
    }
  } catch (e) {
    console.warn('Device permission check notice:', e);
  }

  if (audioOk || videoOk) {
    try {
      localStorage.setItem('sakhinidhi_device_permissions', 'granted');
    } catch {}
    playChime('success');
  }

  return { audio: audioOk, video: videoOk, success: audioOk || videoOk };
}

export function isDevicePermissionsGranted() {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem('sakhinidhi_device_permissions') === 'granted';
  } catch {
    return false;
  }
}

