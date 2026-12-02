# SakhiNidhi — React Native Mobile Application

Standalone, 100% offline-first native Android mobile application for SHG (Self Help Group) microfinance.

## Architecture
- **Framework**: React Native + Expo SDK 52
- **Navigation**: Native Stack + Bottom Tabs with 60fps spring transitions (`react-native-reanimated`)
- **Offline Database**: SQLite (`expo-sqlite`) with WAL mode. All records are saved locally on the device with `synced = 0`.
- **Cloud Sync**: Communicates directly with our secure backend (`/api/sync`). **Zero Supabase credentials or database secrets exist inside the mobile application bundle.**
- **Hardware Integration**: Haptics (`expo-haptics`), Speech narration (`expo-speech`), Camera document capture (`expo-image-picker`), and PDF export (`expo-print`, `expo-sharing`).

---

## 1. Quick Start (Development)
```bash
cd mobile
npm install
npm start
```
Scan the QR code with the **Expo Go** app on your Android phone to test live with hot reload.

---

## 2. 1-Click APK Build (No Android Studio required)
To build a standalone installable `.apk` file via EAS (Expo Application Services):

```bash
# Install EAS CLI globally (if not already installed)
npm install -g eas-cli

# Login to Expo account
eas login

# Build standalone APK
eas build -p android --profile preview
```
When the cloud build finishes (usually 3-5 minutes), EAS will print a direct download URL for the `.apk` file!

---

## 3. Host APK on Landing Page
Download your generated `.apk` and place it in:
```bash
public/downloads/sakhinidhi.apk
```
When visitors click **"डाउनलोड Android APK"** on your landing page, they will receive this pure React Native APK directly!

