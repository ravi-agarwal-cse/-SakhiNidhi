# Changelog

All notable changes to the SakhiNidhi project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-11-24 - Production Release (Milestones M1–M7 Overhaul)

### Milestone 1: Baseline Audit, Code Hygiene & Security Hardening

#### Added
- **`AUDIT.md`**: Initial baseline dual-client audit report cataloging all static analysis warnings, test metrics, build performance, security findings, and dead assets across Web and Mobile.
- **`SECURITY.md`**: Formal security policy and vulnerability disclosure guidelines with detailed remediation notes for all discovered vulnerabilities.
- **`src/lib/toast.js`**: Isolated toast notification pub-sub service (`showToast`, `registerToastHandler`) separating application notification logic from React component exports.
- **`mobile/src/services/secureStorage.js`**: Hardware-backed cryptographic secure storage service implementing the `PROJECT.md` interface contract (`saveSecret`, `getSecret`, `deleteSecret`) backed by `expo-secure-store` (AES-256 GCM in Android KeyStore / iOS Keychain).
- **Web Security Headers**: Strict `Content-Security-Policy`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin` in `vercel.json` and matching meta tags in `index.html`.
- **Mobile Dependency**: Added `"expo-secure-store": "~14.0.0"` to `mobile/package.json`.

#### Changed
- **`api/sync.js`**: Eliminated hardcoded Supabase project URL (`https://yeqjeslifyxvnjxxkjps.supabase.co`) and Anon JWT fallback strings; enforced runtime environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) with HTTP 503 fallback.
- **`backend/server.js`**: Removed hardcoded Supabase URL and dummy key fallback (`dummy_key_until_env_set`); implemented conditional client initialization returning HTTP 503 if unconfigured.
- **`mobile/app.json`**: Configured `"allowBackup": false` under `"android"` to prevent ADB backups; configured `"usesCleartextTraffic": false` under `"android"` to mandate encrypted HTTPS communication.
- **`src/pages/CKYC.jsx`**: Unexported local helper function `isMemberStrictlyVerified` to restore React Fast Refresh compliance; cleaned unused icon imports (`Trash2`, `Building2`, `Filter`, `Smartphone`, `Calendar`).
- **`src/components/Toast.jsx`**: Migrated toast helper logic to `src/lib/toast.js` so `Toast.jsx` exports only the default React component, resolving React Fast Refresh warnings.
- **`src/pages/BankDashboard.jsx`**: Extracted formatted date constant outside component function at module scope, resolving `react(purity)` compiler warning; cleaned unused icon imports.
- **`src/App.jsx`**: Implemented lazy state initialization `useState(getInitialRoute)` to resolve `react(set-state-in-effect)`; reordered `navigateTo` declaration with `useCallback` before `useEffect`, resolving `react(immutability)` and `react-hooks(exhaustive-deps)` warnings; removed unused state `direction` and unused translation instance `i18n`.
- **`src/components/TutorialModal.jsx`**: Wrapped `slides` in `useMemo` and added `slides` and `i18n.language` to `useEffect` dependency array.
- **`mobile/src/screens/ReportsScreen.js`**: Extracted `buildReportHtml` and date evaluation outside component function at module scope, resolving `react(purity)` warning.
- **Mobile Screen Hygiene**: Refactored asynchronous data loading with `useCallback` and safe async initialization across `LoansScreen.js`, `CkycScreen.js`, `HomeScreen.js`, and `MeetingScreen.js`.
- **Workspace Lint Hygiene**: Cleaned unused imports and variables across all web pages, components, and libraries.

#### Removed
- **`src/App.css`**: Removed 184 lines of unreferenced Vite starter boilerplate CSS.
- **`src/assets/hero.png`**: Removed unreferenced starter graphic (6.7 KB).
- **`src/assets/react.svg`**: Removed unreferenced starter React graphic (4.1 KB).
- **`src/assets/vite.svg`**: Removed unreferenced starter Vite graphic (1.5 KB).

---

### Milestone 2: Bug Hunter & Core Reliability

#### Added
- **`src/components/ErrorBoundary.jsx`**: Web crash boundary component with fallback UI, error reporting, and retry handlers.
- **`mobile/src/components/GlobalErrorBoundary.js`**: Mobile bilingual crash recovery component (Hindi/English) preventing unhandled exceptions from terminating the app.
- **Multi-Group Data Isolation**: Scoped Dexie and SQLite queries in `Loans.jsx`, `CKYC.jsx`, and `ReportsScreen.js` by `groupId` to prevent cross-group data leakage.
- **Lifecycle & Memory Hardening**: Cleaned unmanaged timer intervals and subscriptions on unmount across modals (`ConfirmDialog.jsx`, `TripleConfirmationModal.jsx`).

#### Changed
- **`src/pages/Home.jsx` & `src/pages/Loans.jsx`**: Fixed `useEffect` dependency arrays to prevent unnecessary re-fetching and memory leaks.
- **`mobile/src/screens/MeetingScreen.js`**: Fixed broken navigation target from `'Home'` to `'HomeTab'`, preventing navigation crashes upon meeting completion.
- **`src/lib/voice.js`**: Added cancellation of pending `SpeechSynthesis` utterances on component unmount and session teardown.

---

### Milestone 3: Cross-Platform Audio System

#### Added
- **`src/lib/audioService.js`**: Unified web audio player with preloading, sound volume control, audio unlock on first user gesture, procedural Web Audio oscillator synthesis fallback, and memory-bounded debug logging.
- **`mobile/src/services/audio.js`**: Native audio engine built on `expo-av` with iOS `playsInSilentModeIOS: true` and Android audio focus ducking.
- **Audio Assets**: Generated authentic 16-bit mono PCM WAV audio files for 6 sound keys (`tap`, `coin`, `cash`, `success`, `error`, `bell`) in `public/audio/` and `mobile/assets/audio/`.
- **`mobile/metro.config.js`**: Added audio extensions (`mp3`, `wav`, `m4a`, `aac`, `ogg`) to Metro resolver asset extensions for offline bundling.

#### Changed
- Replaced web browser `window.Audio` references in mobile code with platform-specific native `expo-av` driver.
- Configured user-gesture audio unlock listeners on `window` for `touchstart`, `touchend`, `mousedown`, and `keydown`.

---

### Milestone 4: Performance, GPU Animation & Size Reduction

#### Added
- **Route-Level Code Splitting**: Wrapped all 10 page components in `src/App.jsx` with `React.lazy()`:
  `LandingPage`, `DownloadPage`, `BankDashboard`, `AppShell`, `Home`, `Meeting`, `Loans`, `CKYC`, `Reports`, `Onboarding`.
- **Two-Tier Suspense Architecture**: Created `src/components/LoadingFallback.jsx` providing full-page `LoadingFallback` and embedded `TabLoadingFallback` to maintain sticky headers and sidebars during tab transitions without UI flicker.
- **Fine-Grained Vendor Chunking**: Configured prioritized `manualChunks` in `vite.config.js`:
  - `vendor-pdf` (~660 kB): `jspdf`, `jspdf-autotable`, `html2canvas`, `purify`
  - `vendor-react` (~260 kB): `react`, `react-dom`, `i18next`, `react-i18next`
  - `vendor-charts` (~191 kB): `chart.js`, `react-chartjs-2`
  - `vendor-ui` (~158 kB): `framer-motion`, `lucide-react`
  - `vendor-db` (~98 kB): `dexie`, `dexie-react-hooks`
  - `vendor-utils` (~43 kB): `qrcode`, `canvas-confetti`, `@capacitor/core`, `@capacitor/app`
- **Mobile List Virtualization**: Migrated unbounded `.map()` lists to optimized `FlatList` with `windowSize={5}`, `initialNumToRender={12}`, `maxToRenderPerBatch={10}`, and `removeClippedSubviews` across `MeetingScreen.js`, `LoansScreen.js`, and `CkycScreen.js`.
- **Mobile Component Memoization**: Wrapped card renderers with `React.memo` and action callbacks with `useCallback`.
- **Production Console Stripping**: Added `babel-plugin-transform-remove-console` in `mobile/babel.config.js` under `env.production`.
- **Mobile Build Properties**: Enabled Hermes engine (`"jsEngine": "hermes"`) and ProGuard/R8 minification and resource shrinking in `mobile/app.json`.
- **Reduced Motion Accessibility**: Injected `@media (prefers-reduced-motion: reduce)` rules in `src/index.css`.

#### Changed
- **`src/pages/LandingPage.jsx`**: Replaced 3 continuous Gaussian blur divs (`blur-[140px]`, `blur-[130px]`, `blur-[120px]`) with CSS `radial-gradient` backgrounds promoted with `transform-gpu` and `translate3d(0, -7px, 0)`.
- **`src/layouts/AppShell.jsx`**: Enforced locked viewport shell (`fixed inset-0 overflow-hidden`) with scrolling strictly isolated to `<main>`.
- **`index.html`**: Removed destructive `caches.delete()` script and `Cache-Control: no-cache` meta tag.

---

### Milestone 5: UI/UX Redesign & Master Branding

#### Added
- **Master Circular Emblem Integration**: Cropped and processed user's master artwork (`media_1795491985125_6bc06cde.jpg`) to generate 29 production brand assets:
  - `public/logo.png` (512x512 circular emblem with transparency)
  - `public/favicon.ico`, `public/favicon.png`
  - `public/apple-touch-icon.png`
  - `public/icons/icon-16.png`, `public/icons/icon-32.png`, `public/icons/icon-192.png`, `public/icons/icon-512.png`
  - `public/og-image.png`, `public/twitter-image.png`, `public/manifest.json`
  - `mobile/assets/icon.png` (1024x1024)
  - `mobile/assets/adaptive-icon.png` (1024x1024 with safe zone)
  - `mobile/assets/splash-icon.png` (512x512)
  - Android mipmap drawables across `mdpi`, `hdpi`, `xhdpi`, `xxhdpi`, `xxxhdpi` (standard, round, foreground).
- **Responsive Landing Page**: Completely rebuilt `src/pages/LandingPage.jsx` with modern Rural SHG design system:
  - Sticky glass Navbar with responsive mobile hamburger drawer.
  - Hero section with dual CTAs, badge, and live SHG statistics.
  - Interactive Features grid, Testimonials carousel, FAQ accordion, and multi-column Footer.
- **Design Tokens**: Standardized palette tokens in `src/theme/tokens.js` and `mobile/src/theme/colors.js` around Rural SHG Emerald Green (`#165A3E`), Warm Gold/Amber (`#E8892B`), Slate (`#64748B`), and Clean Surface (`#FFFFFF` / `#111827`).

---

### Milestone 6: Android APK Packaging & CI Resolution

#### Added
- **Explicit Offline Pre-Bundling**: Added pre-bundling step in `.github/workflows/build-apk.yml` running `npx react-native bundle` targeting `android/app/src/main/assets/index.android.bundle` before Gradle tasks run.
- **Dual Release Packaging**: Added Google Play Store Android App Bundle generation (`./gradlew bundleRelease`) alongside standalone installable APK (`./gradlew assembleRelease`).
- **CI In-Pipeline Archive Verification**: Implemented validation step checking that `assets/index.android.bundle` and `lib/arm64-v8a/` exist in `SakhiNidhi.apk` and failing the CI job if missing.
- **Automated Packaging Test Suite**: Created `tests/tier1-features/mobile-apk-packaging.test.js` validating workflow triggers, pre-bundling flags, release signing, AAB packaging, CI archive verification, `app.json` Hermes/R8 flags, and AdmZip archive verification algorithm (TC16.1 through TC16.10).
- **Local Diagnostic Script**: Added `"bundle:android"` in `mobile/package.json`.

#### Changed
- **Eliminated Debug Fallback**: Completely removed silent `|| ./gradlew assembleDebug` fallback from CI workflow.
- **Release Signing**: Replaced `signingConfig signingConfigs.release` with `signingConfig signingConfigs.debug` in CI to produce fully signed, installable standalone APKs without requiring manual keystores.
- **Architecture Filtering**: Configured `reactNativeArchitectures=arm64-v8a,armeabi-v7a` in Gradle properties and `"buildArchs": ["arm64-v8a", "armeabi-v7a"]` in `mobile/app.json` under `expo-build-properties` to eliminate x86/x86_64 bloat.
- **CI Gradle Caching**: Integrated `gradle/actions/setup-gradle@v3` and JVM tuning (`-Xmx4096m -XX:MaxMetaspaceSize=1024m`) reducing CI build times.

---

### Milestone 7: E2E Test Suite 100% Pass, Adversarial Hardening & Final Documentation Deliverables

#### Added
- **Tier 5 Adversarial Test Suites**: Created 4 deep white-box stress test suites (27 tests total) in `tests/tier5-adversarial/`:
  - `adversarial-finance-amortization.test.js`: 0% interest rates, micro-principals, fractional paise, negative repayments, rapid multi-loan cycles, boundary late fines.
  - `adversarial-sync-concurrency-rollback.test.js`: SQLite `withTransactionAsync` snapshot rollback on failure, atomic commit, simulated HTTP 500/502 offline deferral, concurrent `syncNow()`.
  - `adversarial-audio-resilience-fallback.test.js`: Procedural synthesis fallback on asset fetch failure, autoplay block handling, `expo-av` error logging, debug log bounded memory cap (100 entries).
  - `adversarial-shg-isolation-memory.test.js`: Multi-tenant SHG isolation across SQLite and Dexie, clean event unsubscription in `subscribeSyncStatus`, audio unlock listener cleanup.
- **Comprehensive Documentation Suite**: Updated `AUDIT.md`, `CHANGELOG.md`, `SECURITY.md`, and generated `REPORT.md` in repository root.

#### Fixed
- **`src/lib/finance.js:180`**: Fixed 0% interest loan evaluation bug where falsy evaluation `Number(monthlyRatePercent) || 2` erroneously charged 2% monthly interest on 0% loans.
- **`src/lib/finance.js:192`**: Fixed micro-principal overcharge bug by clamping intermediate monthly principal payments with `Math.min(remaining, monthlyPrincipal)`.
- **`tests/mocks/expo-sqlite.mock.js:437`**: Fixed relational query substring collision where `'group_id = ?'.includes('id = ?')` caused group queries to be misidentified as member queries.

### Milestone 7 Remediation: Security Posture, Hermes Bytecode, Branding Cleanup & Documentation Fidelity

#### Security & Code Fixes
- **`mobile/src/services/db.js` & `tests/mocks/expo-sqlite.mock.js`**: Removed plaintext `pin TEXT DEFAULT '1234'` column from SQLite `groups` schema and test mock seed; added defensive `PRAGMA table_info(groups)` migration scrubbing/dropping legacy `pin` columns on existing devices.
- **`mobile/src/services/secureStorage.js`**: Added pure-JS FIPS 180-4 SHA-256 and salted 1,000-round iterated PIN helpers (`setGroupPin`, `verifyGroupPin`, `hasGroupPin`, `clearGroupPin`) backed by `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) with constant-time comparison.
- **`src/lib/db.js`, `src/lib/sync.js`, `src/lib/demoData.js`, `src/pages/Onboarding.jsx`**: Removed plaintext `'1234'` group PIN defaults and sync mappings on Web; onboarding PINs are optionally hashed via Web Crypto SHA-256 (`pinHash`) and never synced in plaintext.
- **`android/app/src/main/AndroidManifest.xml`**: Changed `android:allowBackup="true"` to `android:allowBackup="false"`.
- **`backend/server.js`, `api/sync.js`, `render.yaml`, `backend/.env.example`**: Replaced unconditional CORS acceptance and prefix matching with strict `URL(origin).origin` `Set` allowlist validation rejecting unauthorized origins in production; removed hardcoded Supabase project URL and `CORS_ALLOW_ALL=true` defaults from `render.yaml` and `backend/.env.example`.
- **`.github/workflows/build-apk.yml` & `tests/tier1-features/mobile-apk-packaging.test.js`**: Removed `debuggableVariants = ["debug", "release"]` and colliding manual pre-bundle step so React Native Gradle Plugin (`createBundleReleaseJsAndAssets`) compiles true Hermes `.hbc` bytecode (`hermesEnabled=true`), and added `c61fbc03` Hermes magic-header verification in CI.
- **`mobile/src/components/GlobalErrorBoundary.js`**: Fixed undefined theme token `COLORS.muted` -> `COLORS.textMuted`.
- **`mobile/src/screens/ReportsScreen.js`**: Added `escapeHtml()` sanitization for interpolated report metadata in `expo-print` HTML templates.
- **`src/pages/Loans.jsx`, `src/pages/CKYC.jsx`, `scripts/verify-offline.js` & `tests/`**: Resolved `react-hooks(exhaustive-deps)` warnings via `useCallback`, and eliminated all unused-variable warnings across `tests/` and `scripts/` (`0` warnings in `mobile/`, `tests/`, and `scripts/`).

#### Branding & Legacy Cleanup
- **`src/pages/Onboarding.jsx` & `src/components/LoadingFallback.jsx`**: Replaced remaining `₹` placeholder logo divs with `/logo.png`.
- **Removed Legacy Artifacts**: Deleted obsolete `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, stale Capacitor APK `public/downloads/sakhinidhi.apk`, legacy `scripts/build-apk.js`, and stale untracked `android/app/src/main/assets/public/` Capacitor bundle assets.

#### Documentation & Tests
- **Tests**: Added unit tests `T1.SS.06`–`T1.SS.08` (`mobile-secure-storage.test.js`) and `T1.DB.07` (`mobile-sqlite-db.test.js`); updated `TC16.2` & `TC16.6` (`mobile-apk-packaging.test.js`) — **258/258 tests passing across 49 files**.
- **`SECURITY.md`, `REPORT.md`, `AUDIT.md`, `CHANGELOG.md`**: Reconciled all security descriptions, PDF generation details (programmatic `jsPDF` without DOM injection), exact per-tier Vitest counts (`128 + 44 + 11 + 7 + 27 + 41 = 258`), exact `npx oxlint` warning breakdown (`3` intentional Fast Refresh test-contract warnings across `123` files), and honest viewport/native test validation tables.
---

## [Unreleased] - Milestone 7: Adversarial Hardening & Final Release Certification

### Added
- **Tier 5 Adversarial Test Suites** (27 tests across 4 suites):
  - `adversarial-finance-amortization.test.js`: Validates 0% interest calculation, micro-principal rounding, extreme tenures, and negative repayment protections.
  - `adversarial-sync-concurrency-rollback.test.js`: Tests transactional rollback on sync failures, HTTP 500/502 handling, and network drop recovery.
  - `adversarial-audio-resilience-fallback.test.js`: Tests procedural audio synthesis, 404 asset fallbacks, and browser audio gesture block recovery.
  - `adversarial-shg-isolation-memory.test.js`: Confirms multi-tenant SHG data segregation, group balance isolation, and unmount listener cleanups.
- **Dependency & Build Pipeline Hardening**:
  - Added `"expo-asset": "~11.0.1"` to `mobile/package.json` to resolve `@expo/metro-config` dependency requirements during Gradle bundle tasks.
  - Upgraded Java setup in CI to `actions/setup-java@v5` eliminating deprecation warnings.


