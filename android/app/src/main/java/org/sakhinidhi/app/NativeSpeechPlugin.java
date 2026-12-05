package org.sakhinidhi.app;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

/**
 * Native Android speech adapter for the Capacitor application.
 * Recognition prefers an on-device recognizer and falls back to the Android
 * system recognizer when the local recognizer/language is unavailable.
 */
@CapacitorPlugin(
    name = "NativeSpeech",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
    }
)
public class NativeSpeechPlugin extends Plugin {
    private static final String TAG = "SakhiNidhiSpeech";
    private SpeechRecognizer speechRecognizer;
    private boolean usingOnDeviceRecognizer = false;
    private boolean triedSystemFallback = false;
    private boolean recognitionFinished = true;
    private TextToSpeech textToSpeech;
    private boolean ttsReady = false;

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        JSObject result = new JSObject();
        boolean recognitionAvailable = SpeechRecognizer.isRecognitionAvailable(getContext());
        boolean onDeviceAvailable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
        result.put("recognitionAvailable", recognitionAvailable);
        result.put("onDeviceAvailable", onDeviceAvailable);
        result.put("platform", "android");
        call.resolve(result);
    }

    @PluginMethod
    public void startRecognition(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermissionCallback");
            return;
        }
        startRecognitionAfterPermission(call);
    }

    @com.getcapacitor.annotation.PermissionCallback
    private void microphonePermissionCallback(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission was not granted", "MICROPHONE_PERMISSION_DENIED");
            return;
        }
        startRecognitionAfterPermission(call);
    }

    private void startRecognitionAfterPermission(PluginCall call) {
        String requestedLanguageTag = call.getString("languageTag");
        final String languageTag = requestedLanguageTag == null ? "hi-IN" : requestedLanguageTag;
        getActivity().runOnUiThread(() -> {
            try {
                stopRecognizer(false);
                if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                    call.reject("No Android speech recognition service is available", "SPEECH_SERVICE_UNAVAILABLE");
                    return;
                }

                triedSystemFallback = false;
                usingOnDeviceRecognizer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
                recognitionFinished = false;
                createAndStartRecognizer(languageTag, call, usingOnDeviceRecognizer);
            } catch (Exception error) {
                recognitionFinished = true;
                call.reject("Unable to start speech recognition: " + error.getMessage(), "SPEECH_START_FAILED");
            }
        });
    }

    private void createAndStartRecognizer(String languageTag, PluginCall call, boolean onDevice) {
        if (speechRecognizer != null) {
            try { speechRecognizer.destroy(); } catch (Exception ignored) {}
            speechRecognizer = null;
        }

        try {
            if (onDevice && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                speechRecognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            } else {
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            }
        } catch (RuntimeException creationError) {
            if (onDevice && !triedSystemFallback) {
                triedSystemFallback = true;
                createAndStartRecognizer(languageTag, call, false);
                return;
            }
            throw creationError;
        }
        if (speechRecognizer == null) {
            call.reject("Android could not create a speech recognizer", "SPEECH_SERVICE_UNAVAILABLE");
            return;
        }

        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) {
                JSObject event = new JSObject();
                event.put("languageTag", languageTag);
                event.put("engine", onDevice ? "on-device" : "system");
                notifyListeners("speechReady", event);
            }
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {}
            @Override public void onPartialResults(Bundle partialResults) {}
            @Override public void onEvent(int eventType, Bundle params) {}

            @Override public void onResults(Bundle results) {
                if (recognitionFinished) return;
                ArrayList<String> matches = results == null ? null
                    : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                String transcript = matches != null && !matches.isEmpty() ? matches.get(0) : "";
                JSObject event = new JSObject();
                event.put("transcript", transcript);
                event.put("languageTag", languageTag);
                event.put("engine", onDevice ? "on-device" : "system");
                notifyListeners("speechResult", event);
                finishRecognition();
            }

            @Override public void onError(int error) {
                if (recognitionFinished) return;
                // Some on-device recognizers are installed but do not contain the requested language.
                if (onDevice && !triedSystemFallback && (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED
                    || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE
                    || error == SpeechRecognizer.ERROR_SERVER)) {
                    triedSystemFallback = true;
                    usingOnDeviceRecognizer = false;
                    try {
                        createAndStartRecognizer(languageTag, call, false);
                        return;
                    } catch (Exception fallbackError) {
                        Log.w(TAG, "System recognizer fallback failed", fallbackError);
                    }
                }
                JSObject event = new JSObject();
                event.put("error", recognitionErrorName(error));
                event.put("code", error);
                event.put("engine", onDevice ? "on-device" : "system");
                notifyListeners("speechError", event);
                finishRecognition();
            }
        });

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, languageTag);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, onDevice);
        speechRecognizer.startListening(intent);

        JSObject response = new JSObject();
        response.put("started", true);
        response.put("engine", onDevice ? "on-device" : "system");
        response.put("languageTag", languageTag);
        call.resolve(response);
    }

    private String recognitionErrorName(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_NETWORK: return "network";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network-timeout";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no-match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case SpeechRecognizer.ERROR_SERVER: return "server";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED: return "language-not-supported";
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: return "language-unavailable";
            default: return "unknown";
        }
    }

    private void finishRecognition() {
        if (recognitionFinished) return;
        recognitionFinished = true;
        stopRecognizer(false);
        notifyListeners("speechEnd", new JSObject());
    }

    private void stopRecognizer(boolean notifyEnd) {
        if (speechRecognizer != null) {
            try { speechRecognizer.cancel(); } catch (Exception ignored) {}
            try { speechRecognizer.destroy(); } catch (Exception ignored) {}
            speechRecognizer = null;
        }
        if (notifyEnd && !recognitionFinished) {
            recognitionFinished = true;
            notifyListeners("speechEnd", new JSObject());
        }
    }

    @PluginMethod
    public void stopRecognition(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopRecognizer(true);
            call.resolve();
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text");
        if (text == null) text = "";
        String requestedTag = call.getString("languageTag");
        if (requestedTag == null) requestedTag = "hi-IN";
        String utteranceId = call.getString("utteranceId");
        if (utteranceId == null) utteranceId = UUID.randomUUID().toString();
        Double requestedRate = call.getDouble("rate");
        float rate = requestedRate == null ? 1.0f : requestedRate.floatValue();
        if (text.trim().isEmpty()) {
            call.reject("No text was provided", "EMPTY_SPEECH_TEXT");
            return;
        }
        final String finalId = utteranceId;
        final String finalText = text;
        final String finalTag = requestedTag;
        final float finalRate = Math.max(0.5f, Math.min(2.0f, rate));

        getActivity().runOnUiThread(() -> {
            if (textToSpeech != null && ttsReady) {
                speakWithEngine(call, finalText, finalTag, finalId, finalRate);
                return;
            }
            if (textToSpeech != null) {
                call.reject("Android text-to-speech is still initializing", "TTS_INITIALIZING");
                return;
            }
            textToSpeech = new TextToSpeech(getContext(), status -> {
                if (status != TextToSpeech.SUCCESS) {
                    textToSpeech = null;
                    ttsReady = false;
                    call.reject("Android text-to-speech initialization failed", "TTS_UNAVAILABLE");
                    return;
                }
                ttsReady = true;
                textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) {
                        JSObject event = new JSObject();
                        event.put("utteranceId", id);
                        notifyListeners("ttsFinished", event);
                    }
                    @Override public void onError(String id) {
                        JSObject event = new JSObject();
                        event.put("utteranceId", id);
                        event.put("error", "tts-error");
                        notifyListeners("ttsFinished", event);
                    }
                });
                speakWithEngine(call, finalText, finalTag, finalId, finalRate);
            });
        });
    }

    private void speakWithEngine(PluginCall call, String text, String requestedTag, String utteranceId, float rate) {
        Locale requestedLocale = Locale.forLanguageTag(requestedTag);
        int availability = textToSpeech.isLanguageAvailable(requestedLocale);
        Locale selectedLocale = requestedLocale;
        boolean usedFallback = false;
        if (availability < TextToSpeech.LANG_AVAILABLE && requestedTag.toLowerCase(Locale.ROOT).startsWith("en")) {
            selectedLocale = Locale.forLanguageTag("en-US");
            availability = textToSpeech.isLanguageAvailable(selectedLocale);
            usedFallback = true;
        }
        if (availability < TextToSpeech.LANG_AVAILABLE) {
            selectedLocale = Locale.forLanguageTag("hi-IN");
            availability = textToSpeech.isLanguageAvailable(selectedLocale);
            usedFallback = true;
        }
        if (availability < TextToSpeech.LANG_AVAILABLE) {
            call.reject("No compatible Android speech voice is installed", "TTS_LANGUAGE_UNAVAILABLE");
            return;
        }

        int setLanguageResult = textToSpeech.setLanguage(selectedLocale);
        if (setLanguageResult == TextToSpeech.LANG_MISSING_DATA || setLanguageResult == TextToSpeech.LANG_NOT_SUPPORTED) {
            call.reject("The selected Android speech language is unavailable", "TTS_LANGUAGE_UNAVAILABLE");
            return;
        }
        textToSpeech.setSpeechRate(rate);
        Bundle params = new Bundle();
        params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, utteranceId);
        int result = textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        if (result == TextToSpeech.ERROR) {
            call.reject("Android could not start speech output", "TTS_START_FAILED");
            return;
        }
        JSObject response = new JSObject();
        response.put("started", true);
        response.put("utteranceId", utteranceId);
        response.put("requestedLanguage", requestedTag);
        response.put("spokenLanguage", selectedLocale.toLanguageTag());
        response.put("usedFallback", usedFallback);
        call.resolve(response);
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        if (textToSpeech != null) {
            try { textToSpeech.stop(); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        stopRecognizer(false);
        if (textToSpeech != null) {
            try { textToSpeech.stop(); textToSpeech.shutdown(); } catch (Exception ignored) {}
            textToSpeech = null;
            ttsReady = false;
        }
        super.handleOnDestroy();
    }
}
