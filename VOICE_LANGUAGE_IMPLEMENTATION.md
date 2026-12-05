# SakhiNidhi language and voice implementation status

## Browser application

- Retains the existing React/Vite screens and styling.
- Supports the five existing language bundles: Hindi (`hi`), English (`en`), Santhali (`sat`), Ho (`ho`) and Mundari (`mun`).
- Language changes update the active i18next language and document language/font classes without a page reload.
- The selected language is saved synchronously in `localStorage` under `sakhinidhi_lang`, so existing callers that do not await the language-change promise still persist the selection immediately.
- Browser speech recognition and speech synthesis are used only when the browser exposes the relevant Web Speech APIs. Recognition may depend on an online service.
- Hindi/English number-word parsing exists; tribal-language recognition and number parsing require device support and native-speaker validation. The keypad remains available.

## Android APK architecture

The installable APK is the existing Expo / React Native project in `mobile/`. It is a separate application from the React/Vite browser project. This update restores the Android build workflow to that existing React Native project; it does not replace the native APK screens with a WebView and does not change their layout.

The current native app has `expo-speech` for speech output, with its existing Hindi-oriented implementation. Full native multilingual localization and hybrid speech-to-text are **not yet integrated** into `mobile/`. The browser language provider and browser voice APIs do not automatically run inside the React Native APK. Do not describe Santhali, Ho or Mundari Android microphone recognition as supported until the native implementation is added and tested on real devices.

## Android build

GitHub Actions builds the native Expo project by running Expo prebuild and Gradle `assembleRelease` / `bundleRelease`. The workflow verifies the embedded React Native Hermes bundle and native ARM libraries before uploading APK/AAB artifacts.

For a local Windows debug APK, run `build-android-apk.cmd` from the repository root. It generates the native project and copies the resulting debug APK to `SakhiNidhi.apk` in the repository root. A debug APK is for testing, not a production Play Store release.

## Safety

Voice input may only prepare a transcript or candidate field value. It must not approve loans, verify cash handovers, approve financial corrections or bypass the normal role checks and visible confirmation steps.

## Not changed

- No database tables, SQL, Supabase schema or RLS policies.
- No hosting or Vercel configuration.
- No visual redesign of the existing browser or APK screens.


## Build architecture and test-failure correction (2 Dec 2026)

- The Android release workflow targets the existing Expo / React Native project in `mobile/`, matching the repository's APK/AAB packaging tests. The browser remains the Vite application; this does not merge the two UI implementations.
- The workflow builds a standalone release APK and AAB, then verifies the bundled Hermes bytecode and ARM64 native libraries before publishing artifacts.
- Release signing configuration is now checked explicitly; the workflow fails rather than silently continuing if the signing configuration edit was not applied.
- Browser language persistence uses `globalThis.localStorage` behind a guarded storage adapter so it works in browsers, embedded webviews, and test environments where storage may be absent or inaccessible.
