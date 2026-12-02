import { Alert, Platform, ToastAndroid } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Speech from 'expo-speech';

/**
 * SakhiNidhi Native Permissions & Voice Synthesis Engine
 * Works 100% offline using Android's native TextToSpeech driver.
 */

export async function requestCameraPermission() {
  if (Platform.OS === 'web') return true;
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    console.log('[SakhiNidhi Permissions] Camera permission status:', status);
    if (status !== 'granted') {
      Alert.alert(
        'कैमरा अनुमति आवश्यक है',
        'सखीनिधि को सदस्यों की CKYC फोटो और दस्तावेज खींचने के लिए कैमरे की अनुमति चाहिए। कृपया सेटिंग्स में जाकर अनुमति दें।',
        [{ text: 'ठीक है' }]
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[SakhiNidhi Permissions] Error requesting camera permission:', err);
    return false;
  }
}

export async function requestMediaLibraryPermission() {
  if (Platform.OS === 'web') return true;
  try {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    console.log('[SakhiNidhi Permissions] Media library status:', status);
    if (status !== 'granted') {
      Alert.alert(
        'स्टोरेज अनुमति आवश्यक है',
        'दस्तावेज और पासबुक रसीदें सेव करने के लिए गैलरी/स्टोरेज की अनुमति चाहिए।',
        [{ text: 'ठीक है' }]
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[SakhiNidhi Permissions] Error requesting media library permission:', err);
    return false;
  }
}

export async function requestAllAppPermissions() {
  if (Platform.OS === 'web') return true;
  const camGranted = await requestCameraPermission();
  const mediaGranted = await requestMediaLibraryPermission();
  return camGranted && mediaGranted;
}

/**
 * 100% Offline-Capable Hindi Native Text-To-Speech
 * Connects directly to Android native TextToSpeech engine with fallback
 */
export async function speakHindi(text, options = {}) {
  if (!text) return;

  console.log('[SakhiNidhi Audio] Initiating speech playback for:', text.slice(0, 50));

  try {
    // 1. If currently speaking, stop previous utterance immediately
    const isSpeaking = await Speech.isSpeakingAsync();
    if (isSpeaking) {
      console.log('[SakhiNidhi Audio] Halting prior active speech utterance.');
      await Speech.stop();
    }

    // 2. Query installed native voices on the device
    let targetLanguage = 'hi-IN';
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      console.log(`[SakhiNidhi Audio] Detected ${voices?.length || 0} local system voices.`);
      
      const hasHindiVoice = voices && voices.some(v => 
        v.language && (
          v.language.toLowerCase().startsWith('hi') ||
          v.language.toLowerCase().includes('hin') ||
          v.identifier?.toLowerCase().includes('hin')
        )
      );

      if (hasHindiVoice) {
        targetLanguage = 'hi-IN';
        console.log('[SakhiNidhi Audio] Hindi (hi-IN) voice confirmed on device.');
      } else {
        console.log('[SakhiNidhi Audio] No specific hi-IN voice found offline; using default system engine.');
        targetLanguage = undefined; // Android system default voice
      }
    } catch (voiceErr) {
      console.warn('[SakhiNidhi Audio] Voice enumeration warning:', voiceErr);
      targetLanguage = 'hi-IN';
    }

    // 3. Show a gentle visual toast if on Android so user knows sound is playing
    if (Platform.OS === 'android') {
      ToastAndroid.show('🔊 बोल रहा है... (वॉल्यूम चेक करें)', ToastAndroid.SHORT);
    }

    // 4. Trigger Native TTS Playback
    Speech.speak(text, {
      language: targetLanguage,
      pitch: options.pitch || 1.0,
      rate: options.rate || 0.94,
      onStart: () => {
        console.log('[SakhiNidhi Audio] ✅ Native TTS playback started successfully.');
      },
      onDone: () => {
        console.log('[SakhiNidhi Audio] ✅ Native TTS playback completed.');
      },
      onStopped: () => {
        console.log('[SakhiNidhi Audio] ⏹️ Native TTS playback stopped.');
      },
      onError: (err) => {
        console.warn('[SakhiNidhi Audio] ⚠️ TTS error encountered, attempting raw fallback:', err);
        // Fallback without language constraint
        try {
          Speech.speak(text, {
            pitch: 1.0,
            rate: 0.95,
            onStart: () => console.log('[SakhiNidhi Audio] Fallback TTS started.')
          });
        } catch (innerErr) {
          console.error('[SakhiNidhi Audio] Critical TTS failure:', innerErr);
        }
      }
    });
  } catch (err) {
    console.error('[SakhiNidhi Audio] Fatal error invoking Speech.speak:', err);
  }
}
