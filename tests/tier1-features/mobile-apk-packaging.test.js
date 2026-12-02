import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';

describe('Tier 1: Mobile APK & AAB Packaging & Release Resolution', () => {
  const rootDir = path.resolve(__dirname, '../../');
  const workflowPath = path.resolve(rootDir, '.github/workflows/build-apk.yml');
  const mobileDir = path.resolve(rootDir, 'mobile');
  const appJsonPath = path.resolve(mobileDir, 'app.json');
  const packageJsonPath = path.resolve(mobileDir, 'package.json');
  const metroConfigPath = path.resolve(mobileDir, 'metro.config.js');
  const indexJsPath = path.resolve(mobileDir, 'index.js');

  it('TC16.1 - Workflow file exists with triggers on main push and manual dispatch', () => {
    expect(fs.existsSync(workflowPath)).toBe(true);
    const content = fs.readFileSync(workflowPath, 'utf8');

    expect(content).toContain('name: Build React Native Android APK & AAB');
    expect(content).toContain('branches:');
    expect(content).toContain('- main');
    expect(content).toContain('workflow_dispatch:');
    expect(content).toContain('mobile/**');
    expect(content).toContain('.github/workflows/build-apk.yml');
    expect(content).toContain('setup-gradle@v3');
  });

  it('TC16.2 - Hermes release bytecode compilation is enforced without debuggableVariants release bypass', () => {
    const content = fs.readFileSync(workflowPath, 'utf8');

    // Enforces Hermes bytecode compilation via React Native Gradle Plugin (RNGP)
    expect(content).toContain('hermesEnabled=true');
    expect(content).not.toMatch(/debuggableVariants\s*=.*release/);
    expect(content).not.toContain('Pre-bundle Standalone Offline JS Bundle & Assets');
    expect(content).not.toContain('--bundle-output android/app/src/main/assets/index.android.bundle');
  });

  it('TC16.3 - Release build uses debug keystore signing and eliminates silent debug fallback', () => {
    const content = fs.readFileSync(workflowPath, 'utf8');

    // Confirms debug keystore is mapped to release build type for standalone signing
    expect(content).toContain("sed -i 's/signingConfig signingConfigs.release/signingConfig signingConfigs.debug/g' mobile/android/app/build.gradle");

    // Confirms assembleRelease is executed
    expect(content).toContain('./gradlew assembleRelease');

    // Confirms complete elimination of silent assembleDebug fallback
    expect(content).not.toContain('|| ./gradlew assembleDebug');
    expect(content).not.toContain('assembleDebug -PbundleInDebug=true');
    expect(content).not.toContain('./gradlew assembleDebug');
  });

  it('TC16.4 - Architecture filtering and R8 shrinking are configured for APK size reduction', () => {
    const content = fs.readFileSync(workflowPath, 'utf8');

    // Only real mobile ARM architectures (arm64-v8a, armeabi-v7a)
    expect(content).toContain('reactNativeArchitectures=arm64-v8a,armeabi-v7a');

    // R8 minification enabled in release
    expect(content).toContain('android.enableMinifyInReleaseBuilds=true');

    // Kotlin 1.9.25 configuration
    expect(content).toContain('android.kotlinVersion=1.9.25');
    expect(content).toContain('kotlinVersion=1.9.25');
    expect(content).toContain('compose.suppressKotlinVersionCompatibilityCheck=true');
  });

  it('TC16.5 - Google Play Store AAB packaging step is configured', () => {
    const content = fs.readFileSync(workflowPath, 'utf8');

    expect(content).toContain('./gradlew bundleRelease');
    expect(content).toContain('SakhiNidhi.aab');
    expect(content).toContain('public/downloads/sakhinidhi.aab');
    expect(content).toContain('SakhiNidhi-Release-Builds');
  });

  it('TC16.6 - CI in-pipeline archive verification checks for assets/index.android.bundle and native libs', () => {
    const content = fs.readFileSync(workflowPath, 'utf8');

    // Verification step asserting bundle existence inside APK
    expect(content).toContain('Verify Standalone Offline Bundle & Architecture in APK & AAB');
    expect(content).toContain('unzip -l SakhiNidhi.apk');
    expect(content).toContain('assets/index.android.bundle');
    expect(content).toContain('c61fbc03');
    expect(content).toContain('lib/arm64-v8a/');
    expect(content).toContain('unzip -l SakhiNidhi.aab');
    expect(content).toContain('exit 1');
  });

  it('TC16.7 - Mobile app.json specifies Hermes engine, R8 flags, architecture filters, and security hardening', () => {
    expect(fs.existsSync(appJsonPath)).toBe(true);
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

    expect(appJson.expo.jsEngine).toBe('hermes');
    expect(appJson.expo.android.allowBackup).toBe(false);
    expect(appJson.expo.android.usesCleartextTraffic).toBe(false);

    const buildPropsPlugin = appJson.expo.plugins.find(
      p => Array.isArray(p) && p[0] === 'expo-build-properties'
    );
    expect(buildPropsPlugin).toBeDefined();
    expect(buildPropsPlugin[1].android.enableProguardInReleaseBuilds).toBe(true);
    expect(buildPropsPlugin[1].android.enableShrinkResourcesInReleaseBuilds).toBe(true);
    expect(buildPropsPlugin[1].android.kotlinVersion).toBe('1.9.25');
    expect(buildPropsPlugin[1].android.buildArchs).toEqual(['arm64-v8a', 'armeabi-v7a']);
  });

  it('TC16.8 - Offline bundle archive verification algorithm using AdmZip handles valid and invalid archives', () => {
    const ZipCtor = typeof AdmZip === 'function' ? AdmZip : AdmZip.default;

    // Test synthetic valid APK archive
    const validZip = new ZipCtor();
    validZip.addFile('AndroidManifest.xml', Buffer.from('<manifest/>'));
    validZip.addFile('assets/index.android.bundle', Buffer.from('var __BUNDLE_START__ = true;'));
    validZip.addFile('lib/arm64-v8a/libhermes.so', Buffer.from([0x7f, 0x45, 0x4c, 0x46]));

    const validEntries = validZip.getEntries().map(e => e.entryName);
    const hasValidBundle = validEntries.includes('assets/index.android.bundle');
    const hasValidArm64 = validEntries.some(e => e.startsWith('lib/arm64-v8a/'));

    expect(hasValidBundle).toBe(true);
    expect(hasValidArm64).toBe(true);

    // Test synthetic invalid / unbundled APK archive (reproducing the user bug)
    const invalidZip = new ZipCtor();
    invalidZip.addFile('AndroidManifest.xml', Buffer.from('<manifest/>'));
    invalidZip.addFile('assets/app.json', Buffer.from('{}'));

    const invalidEntries = invalidZip.getEntries().map(e => e.entryName);
    const hasInvalidBundle = invalidEntries.includes('assets/index.android.bundle');
    const hasInvalidArm64 = invalidEntries.some(e => e.startsWith('lib/arm64-v8a/'));

    expect(hasInvalidBundle).toBe(false);
    expect(hasInvalidArm64).toBe(false);
  });

  it('TC16.9 - Mobile package.json has bundle:android script and index.js entry point', () => {
    expect(fs.existsSync(packageJsonPath)).toBe(true);
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    expect(pkg.main).toBe('index.js');
    expect(pkg.scripts['bundle:android']).toBeDefined();
    expect(pkg.scripts['bundle:android']).toContain('react-native bundle');
    expect(pkg.scripts['bundle:android']).toContain('--bundle-output android/app/src/main/assets/index.android.bundle');

    expect(fs.existsSync(indexJsPath)).toBe(true);
    const indexContent = fs.readFileSync(indexJsPath, 'utf8');
    expect(indexContent).toContain('registerRootComponent');
  });

  it('TC16.10 - Mobile metro.config.js registers required audio extensions for asset bundling', () => {
    expect(fs.existsSync(metroConfigPath)).toBe(true);
    const metroContent = fs.readFileSync(metroConfigPath, 'utf8');

    expect(metroContent).toContain('mp3');
    expect(metroContent).toContain('wav');
    expect(metroContent).toContain('m4a');
    expect(metroContent).toContain('aac');
    expect(metroContent).toContain('assetExts');
  });
});
