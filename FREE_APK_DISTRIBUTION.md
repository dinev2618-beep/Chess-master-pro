# CHESS MASTER PRO — Free Direct Android Distribution (No Google Play Store)

You can distribute **CHESS MASTER PRO** completely free (**$0**), with **no Google Play Store account required**.

> **Honest Note About the `.apk` Binary:**  
> This web workspace does not include Java or the Android SDK, so it cannot compile a binary `.apk` file directly inside the browser container. Instead, everything is **100% pre-configured** so you can either share the instant installable app link right now OR generate a **signed, lightweight `.apk` with a free permanent download link** in ~3 minutes using GitHub Actions (included at `.github/workflows/build-free-apk.yml`).

---

## Option 1 — Instant Free Shareable Link (Works Right Now, $0)

Share your live **CHESS MASTER PRO** app URL directly with anyone:
- **Shared App Link:** `https://ais-pre-ebnfql7pk2e4gtw2prvbqp-167305920629.asia-northeast1.run.app`
- Works like a native full-screen Android app when installed from Chrome (**⋮ → Install app / Add to Home screen**).
- Caches assets via the built-in Service Worker so the **AI / GM engine, 228 puzzles, 88 strategy guides, clocks, themes, and 3-language rules intro** work completely **offline**.

---

## Option 2 — Build a Signed Lightweight `.apk` Free via GitHub Releases ($0)

No Android Studio or coding needed!

1. Click the **GitHub** button in chat to sync this project to a **public GitHub repository** (free).
2. GitHub automatically runs **`.github/workflows/build-free-apk.yml`**, which:
   - Builds your optimized `dist/` web bundle (entire app + GM engine + 228 puzzles + 88 guides bundled **offline inside the APK**).
   - Wraps it in **Capacitor Android** with portrait & landscape rotation (`fullSensor`), your icons, and `minifyEnabled` + `shrinkResources` enabled for a lightweight APK (~4–10 MB).
   - Signs the release APK with **v1 + v2 + v3 signatures** using `apksigner`.
   - Publishes **`chess-master-pro-release.apk`** on a public **GitHub Release**.
3. Your **free, permanent, shareable direct APK download link** will be:
   ```
   https://github.com/<YOUR_USERNAME>/<YOUR_REPO>/releases/latest/download/chess-master-pro-release.apk
   ```
   *(If you ever want to re-run the build manually: go to your repo → **Actions** → **Build Free Signed Android APK** → **Run workflow**.)*

### Optional: Keep the Same Signing Key for Future Updates
If you plan to release v1.1 / v2.0 updates that install directly over v1.0 without uninstalling:
1. Generate a free private keystore once:
   ```bash
   keytool -genkeypair -v -keystore chessmaster.keystore -alias chessmasterpro -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Base64-encode it and add these **GitHub Repository Secrets** (*Settings → Secrets and variables → Actions*):
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`chessmasterpro`)
   - `ANDROID_KEY_PASSWORD`

*(If you skip this step, the workflow automatically generates a fresh release key and still outputs a valid, signed, installable APK.)*

### Optional: Online Multiplayer Inside the APK
By default, the APK loads locally from inside the phone so **everything works 100% offline**. If you also want **Online Multiplayer** inside the native APK, uncomment `server.url` inside `capacitor.config.ts` and set it to your live HTTPS server URL before pushing.

---

## Android Phone Installation Instructions (Share With Your Users)

1. Tap the free download link to download **`chess-master-pro-release.apk`**.
2. Open the downloaded file from the notification bar or **Files → Downloads**.
3. If Android shows *"For your security, your phone isn't allowed to install unknown apps from this source"*:
   - Tap **Settings**
   - Toggle **Allow from this source** ON
   - Press Back
4. Tap **Install**, then **Open**.
5. Once installed, **CHESS MASTER PRO** works **offline** for:
   - Easy, Medium, Hard, Expert & Grandmaster (GM) AI opponents
   - Local 2-player chess with 30- and 60-minute clocks
   - Threefold repetition auto-draw & 2-illegal-move loss rule
   - 228 verified tactical puzzles & 88 GM-engine-powered strategy guides
   - Save & resume games, match history, stats & analysis
   - English, Sinhala & Tamil rules intro, custom 2D/3D themes & sound effects
   - Portrait and landscape rotation

*(Online multiplayer and leaderboard sync require an internet connection.)*
