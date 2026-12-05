import { Capacitor, registerPlugin } from '@capacitor/core';

// Registered on every platform; only invoked when running inside the Android APK.
export const NativeSpeech = registerPlugin('NativeSpeech');

export const SPEECH_LOCALES = Object.freeze({
  hi: 'hi-IN',
  en: 'en-IN',
  sat: 'sat-IN',
  ho: 'ho-IN',
  mun: 'mun-IN'
});

export function getSpeechLocale(languageCode = 'hi') {
  const normalized = String(languageCode || 'hi').toLowerCase().split('-')[0];
  return SPEECH_LOCALES[normalized] || 'hi-IN';
}

export function isNativeAndroid() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function getNativeSpeechCapabilities() {
  if (!isNativeAndroid()) {
    return { platform: 'web', recognitionAvailable: false, onDeviceAvailable: false };
  }
  try {
    return await NativeSpeech.getCapabilities();
  } catch {
    return { platform: 'android', recognitionAvailable: false, onDeviceAvailable: false };
  }
}
