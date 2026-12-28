# Google Play Store Publishing Guide — CHESS MASTER PRO

Your app is fully prepared for Google Play submission using either **Bubblewrap (TWA)** or **Capacitor**.

> **Note:** Google Play requires a one-time **$25 USD** developer account registration and manual upload inside your own Google Play Console account. No AI assistant can publish directly into your Google account on your behalf.

## Pre-configured Files Ready in This Repo
- `public/privacy.html` — Live Privacy Policy URL: `https://ais-pre-ebnfql7pk2e4gtw2prvbqp-167305920629.asia-northeast1.run.app/privacy.html`
- `public/.well-known/assetlinks.json` — Digital Asset Links template for fullscreen Trusted Web Activity (no Chrome bar)
- `twa-manifest.json` — Bubblewrap TWA config (portrait & landscape, `#09090B`, `com.chessmasterpro.app`)
- `capacitor.config.ts` — Capacitor Android config (`com.chessmasterpro.app`, `webDir: "dist"`)
- `public/pwa-512x512.png` — Ready 512×512 PNG Play Store app icon

## Option A — Fast Google Play Bundle (`.aab`) with Bubblewrap (TWA)
```bash
npm install -g @bubblewrap/cli
bubblewrap build
```
When prompted, create your private keystore (keep it safe forever!). Bubblewrap generates:
- `app-release-bundle.aab` (upload this to Google Play Console)
- `app-release-signed.apk` (test directly on your Android phone)

After uploading to Google Play Console:
1. Open **Setup → App signing** and copy the **SHA-256 certificate fingerprint**.
2. Paste it into `public/.well-known/assetlinks.json` and redeploy so the app opens fullscreen without a browser bar.

## Option B — Standalone Offline Android Bundle (`.aab` / `.apk`) with Capacitor
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
```
Inside `android/app/src/main/AndroidManifest.xml`, add `android:screenOrientation="fullSensor"` on `<activity>` to allow rotating in both portrait and landscape.
Then build:
- Free sideloadable APK: `cd android && ./gradlew assembleDebug`
- Signed Play Store AAB: `cd android && ./gradlew bundleRelease`

## Play Store Listing Text (Ready to Copy)
- **App Name:** CHESS MASTER PRO
- **Category:** Games → Board
- **Short Description (≤80 chars):** Offline & online chess, AI levels, 228 puzzles, clocks & 88 strategy guides.
- **Privacy Policy URL:** `https://ais-pre-ebnfql7pk2e4gtw2prvbqp-167305920629.asia-northeast1.run.app/privacy.html`
- **Assets Required:** 512×512 icon (included), 1024×500 feature graphic, and 2–8 phone screenshots (portrait or landscape).
